package com.valleylog.farm;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.catalog.NexusMods;
import com.valleylog.farm.FarmSnapshot.InstalledMod;
import com.valleylog.progress.ProgressCalculator;
import com.valleylog.progress.SaveProgress;

import tools.jackson.databind.json.JsonMapper;

@Service
public class FarmService {

    private final FarmRepository farms;
    private final ProgressCalculator calculator;
    private final FarmHistory history;
    private final FarmGoals goals;
    private final FarmOwners owners;
    private final FarmPhotos photos;
    private final PrivateSections privateSections;
    private final NexusMods nexusMods;
    private final JsonMapper jsonMapper;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    public FarmService(FarmRepository farms, ProgressCalculator calculator, FarmHistory history, FarmGoals goals,
                       FarmOwners owners, FarmPhotos photos, PrivateSections privateSections, NexusMods nexusMods, JsonMapper jsonMapper, ApplicationEventPublisher events, Clock clock) {
        this.farms = farms;
        this.calculator = calculator;
        this.history = history;
        this.goals = goals;
        this.owners = owners;
        this.photos = photos;
        this.privateSections = privateSections;
        this.nexusMods = nexusMods;
        this.jsonMapper = jsonMapper;
        this.events = events;
        this.clock = clock;
    }

    /** 새로 만든 농장과 그 수집 토큰. 토큰은 다시 가져올 수 없다. */
    public record CreatedFarm(UUID farmId, String ingestToken) {}

    @Transactional
    public CreatedFarm create(String name) {
        String token = IngestTokens.generate();
        Farm farm = new Farm(UUID.randomUUID(), name, IngestTokens.hash(token), clock.instant());
        farms.save(farm);
        return new CreatedFarm(farm.getId(), token);
    }

    /**
     * 주인이 농장에 별명을 붙인다. 비우면 게임 속 이름으로 돌아간다. 이미 쓴 글의 이름은 쓸 때의 것이 남는다.
     * 줄바꿈이나 보이지 않는 글자로 화면을 흐트러뜨리거나 빈 이름처럼 보이게 할 수 없도록 지운다.
     */
    @Transactional
    public void rename(UUID farmId, String name, String ownerToken) {
        owners.require(farmId, ownerToken);
        farms.rename(farmId, cleanName(name));
        events.publishEvent(new FarmUpdatedEvent(farmId, clock.instant()));
    }

    static String cleanName(String name) {
        if (name == null) {
            return null;
        }
        String clean = name.replaceAll("[\\s\\p{Z}\\p{Cc}]+", " ").replaceAll("[\\p{Cf}\\x{3164}\\x{115F}\\x{1160}\\x{FFA0}]", "").strip();
        return clean.isEmpty() ? null : clean;
    }

    /** 농장에 새 수집 토큰을 주고, 여기서만 돌려준다. 옛 토큰은 바로 쓸 수 없게 된다. */
    @Transactional
    public String replaceToken(UUID farmId, String oldToken) {
        String token = IngestTokens.generate();
        if (farms.replaceTokenHash(farmId, IngestTokens.hash(oldToken), IngestTokens.hash(token)) == 0) {
            throw new InvalidIngestTokenException();
        }
        farms.removeOwners(farmId);
        return token;
    }

    /** 운영자용: 열쇠를 잃었거나 빼앗긴 주인을 위해, 옛 토큰 없이 새 수집 토큰을 만든다. */
    @Transactional
    public String resetToken(UUID farmId) {
        String token = IngestTokens.generate();
        if (farms.resetTokenHash(farmId, IngestTokens.hash(token)) == 0) {
            throw new FarmNotFoundException(farmId);
        }
        farms.removeOwners(farmId);
        return token;
    }

    /** 운영자용: 농장과 그 기록을 지운다. 그 뒤로 이 농장의 모드는 거절된다. */
    @Transactional
    public void delete(UUID farmId) {
        if (farms.deleteFarm(farmId) == 0) {
            throw new FarmNotFoundException(farmId);
        }
    }

    /** 수집 토큰이 어느 농장의 것인지 찾는다. */
    @Transactional(readOnly = true)
    public UUID authenticate(String token) {
        if (token == null || !token.startsWith(IngestTokens.PREFIX)) {
            throw new InvalidIngestTokenException();
        }
        return farms.findByIngestTokenHash(IngestTokens.hash(token))
                .map(Farm::getId)
                .orElseThrow(InvalidIngestTokenException::new);
    }

    /**
     * 더 새로운 스냅샷이 저장되어 있지 않으면 저장한다. 미래의 스냅샷(시계가 틀렸거나 누군가 농장을 막으려는 경우)은
     * 지금 찍은 것으로 본다. 그러지 않으면 그때까지 아무것도 들어오지 못한다.
     *
     * @return 스냅샷을 저장했는지
     */
    @Transactional
    public boolean applySnapshot(UUID farmId, FarmSnapshot snapshot) {
        Instant now = clock.instant();
        FarmSnapshot stamped = snapshot.capturedAt() == null || snapshot.capturedAt().isAfter(now)
                ? snapshot.withCapturedAt(now) : snapshot;
        Farm farm = farms.findById(farmId).orElseThrow(() -> new FarmNotFoundException(farmId));
        FarmSnapshot previous = snapshot(farm);
        // 세이브에는 시각이 없고, 모드는 늘 시각을 보낸다.
        boolean fromMod = stamped.timeOfDay() != null || stamped.installId() != null;
        int updated = farms.applySnapshot(farmId, jsonMapper.writeValueAsString(stamped), stamped.capturedAt(), now);
        if (updated == 1) {
            history.record(farmId, previous, stamped);
            goals.check(farmId, stamped);
            events.publishEvent(new FarmUpdatedEvent(farmId, stamped.capturedAt()));
            if (fromMod && farm.getLinkedAt() == null && farms.link(farmId, now) == 1) {
                events.publishEvent(new FarmLinkedEvent(farmId));
            }
        }
        return updated == 1;
    }

    /** 게임 속 날짜별로 농장이 성장한 과정. */
    @Transactional(readOnly = true)
    public HistoryView history(UUID farmId) {
        FarmSnapshot current = storedSnapshot(farmId);
        return current == null ? new HistoryView(List.of()) : history.view(farmId, current);
    }

    private FarmSnapshot storedSnapshot(UUID farmId) {
        return snapshot(farms.findById(farmId).orElseThrow(() -> new FarmNotFoundException(farmId)));
    }

    private FarmSnapshot snapshot(Farm farm) {
        return farm.getSnapshot() == null ? null : jsonMapper.readValue(farm.getSnapshot(), FarmSnapshot.class);
    }

    /** 주인이 아닌 사람이 보는 농장. 비공개로 돌린 탭의 데이터는 빠져 있다. */
    @Transactional(readOnly = true)
    public FarmView view(UUID farmId) {
        return view(farmId, null);
    }

    /** @param ownerToken 이 농장 주인의 것이면 비공개로 돌린 탭의 데이터도 넣는다 */
    @Transactional(readOnly = true)
    public FarmView view(UUID farmId, String ownerToken) {
        Farm farm = farms.findById(farmId).orElseThrow(() -> new FarmNotFoundException(farmId));
        FarmSnapshot snapshot = snapshot(farm);
        FarmPhotos.State photo = photos.state(farmId);
        String name = farm.getName() != null ? farm.getName() : snapshot != null ? snapshot.farmName() : null;
        List<String> secret = privateSections.of(farmId);
        List<String> hidden = secret.isEmpty() || owners.isOwner(farmId, ownerToken) ? List.of() : secret;
        SaveProgress progress = snapshot == null ? null : calculator.calculate(snapshot);
        if (progress != null && hidden.contains(PrivateSections.STORAGE)) {
            progress = progress.withoutItemsOwned();
        }
        return new FarmView(
                farm.getId(),
                name,
                farm.getSnapshotCapturedAt(),
                farm.getSnapshotReceivedAt(),
                progress,
                snapshot == null ? null : snapshot.smapiVersion(),
                snapshot == null || hidden.contains(PrivateSections.MODS) ? null : withNexusIds(snapshot.mods()),
                snapshot == null ? null : snapshot.installId(),
                photo.photo(),
                photo.off(),
                secret);
    }

    /** 모드가 보내지 않은 Nexus 페이지 번호를, 알려진 것이면 채운다. */
    private List<InstalledMod> withNexusIds(List<InstalledMod> mods) {
        return mods == null ? null : mods.stream()
                .map(m -> m.nexusId() != null ? m : m.withNexusId(nexusMods.find(m.id())))
                .toList();
    }
}
