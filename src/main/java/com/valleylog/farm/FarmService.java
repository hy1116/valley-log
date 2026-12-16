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

import tools.jackson.databind.json.JsonMapper;

@Service
public class FarmService {

    private final FarmRepository farms;
    private final ProgressCalculator calculator;
    private final FarmHistory history;
    private final NexusMods nexusMods;
    private final JsonMapper jsonMapper;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    public FarmService(FarmRepository farms, ProgressCalculator calculator, FarmHistory history, NexusMods nexusMods,
                       JsonMapper jsonMapper, ApplicationEventPublisher events, Clock clock) {
        this.farms = farms;
        this.calculator = calculator;
        this.history = history;
        this.nexusMods = nexusMods;
        this.jsonMapper = jsonMapper;
        this.events = events;
        this.clock = clock;
    }

    /** A newly created farm and its ingest token; the token cannot be retrieved again. */
    public record CreatedFarm(UUID farmId, String ingestToken) {}

    @Transactional
    public CreatedFarm create(String name) {
        String token = IngestTokens.generate();
        Farm farm = new Farm(UUID.randomUUID(), name, IngestTokens.hash(token), clock.instant());
        farms.save(farm);
        return new CreatedFarm(farm.getId(), token);
    }

    /** Gives the farm a new ingest token, returned only here. The old one stops working at once. */
    @Transactional
    public String replaceToken(UUID farmId, String oldToken) {
        String token = IngestTokens.generate();
        if (farms.replaceTokenHash(farmId, IngestTokens.hash(oldToken), IngestTokens.hash(token)) == 0) {
            throw new InvalidIngestTokenException();
        }
        farms.removeGuestbookOwners(farmId);
        return token;
    }

    /** For the operator: a new ingest token without the old one, for an owner who lost it or was locked out. */
    @Transactional
    public String resetToken(UUID farmId) {
        String token = IngestTokens.generate();
        if (farms.resetTokenHash(farmId, IngestTokens.hash(token)) == 0) {
            throw new FarmNotFoundException(farmId);
        }
        farms.removeGuestbookOwners(farmId);
        return token;
    }

    /** For the operator: deletes the farm with its history. Its mod is refused from then on. */
    @Transactional
    public void delete(UUID farmId) {
        if (farms.deleteFarm(farmId) == 0) {
            throw new FarmNotFoundException(farmId);
        }
    }

    /** Resolves the farm an ingest token belongs to. */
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
     * Stores the snapshot unless a newer one is already stored. One from the future (a wrong clock, or someone
     * wanting to block the farm) counts as taken now; otherwise it would keep out everything until then.
     *
     * @return whether the snapshot was stored
     */
    @Transactional
    public boolean applySnapshot(UUID farmId, FarmSnapshot snapshot) {
        Instant now = clock.instant();
        FarmSnapshot stamped = snapshot.capturedAt() == null || snapshot.capturedAt().isAfter(now)
                ? snapshot.withCapturedAt(now) : snapshot;
        Farm farm = farms.findById(farmId).orElseThrow(() -> new FarmNotFoundException(farmId));
        FarmSnapshot previous = snapshot(farm);
        // Saves do not tell the time of day, the mod always does.
        boolean fromMod = stamped.timeOfDay() != null || stamped.installId() != null;
        int updated = farms.applySnapshot(farmId, jsonMapper.writeValueAsString(stamped), stamped.capturedAt(), now);
        if (updated == 1) {
            history.record(farmId, previous, stamped);
            events.publishEvent(new FarmUpdatedEvent(farmId, stamped.capturedAt()));
            if (fromMod && farm.getLinkedAt() == null && farms.link(farmId, now) == 1) {
                events.publishEvent(new FarmLinkedEvent(farmId));
            }
        }
        return updated == 1;
    }

    /** How the farm grew, by in-game day. */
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

    @Transactional(readOnly = true)
    public FarmView view(UUID farmId) {
        Farm farm = farms.findById(farmId).orElseThrow(() -> new FarmNotFoundException(farmId));
        FarmSnapshot snapshot = snapshot(farm);
        String name = farm.getName() != null ? farm.getName() : snapshot != null ? snapshot.farmName() : null;
        return new FarmView(
                farm.getId(),
                name,
                farm.getSnapshotCapturedAt(),
                farm.getSnapshotReceivedAt(),
                snapshot == null ? null : calculator.calculate(snapshot),
                snapshot == null ? null : snapshot.smapiVersion(),
                snapshot == null ? null : withNexusIds(snapshot.mods()),
                snapshot == null ? null : snapshot.installId());
    }

    /** Fills in the Nexus page numbers the mod did not send, for those that are known. */
    private List<InstalledMod> withNexusIds(List<InstalledMod> mods) {
        return mods == null ? null : mods.stream()
                .map(m -> m.nexusId() != null ? m : m.withNexusId(nexusMods.find(m.id())))
                .toList();
    }
}
