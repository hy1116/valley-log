package com.valleylog.farm;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.catalog.GameCatalog;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.progress.CollectionProgress;
import com.valleylog.progress.CommunityCenterProgress;
import com.valleylog.progress.ProgressCalculator;
import com.valleylog.progress.SaveProgress;
import com.valleylog.progress.SaveProgress.FarmerProgress;

import tools.jackson.databind.json.JsonMapper;

/**
 * 농장 주인이 정한 목표. 스냅샷이 올 때마다 확인해서, 처음 달성한 날을 남긴다. 나중에 이전 날로 돌아가도 달성한
 * 기록은 지우지 않는다.
 */
@Component
public class FarmGoals {

    /** 달성한 것까지 합쳐 농장 하나가 가질 수 있는 목표 수. */
    static final int MAX_GOALS = 1000;
    /** 주인이 직접 적고 직접 체크하는 목표의 섹션. */
    static final String CUSTOM = "custom";
    static final int MAX_TITLE = 100;

    private static final Logger log = LoggerFactory.getLogger(FarmGoals.class);

    private final JdbcClient jdbc;
    private final FarmRepository farms;
    private final FarmOwners owners;
    private final ProgressCalculator calculator;
    private final GameCatalog catalog;
    private final JsonMapper jsonMapper;
    private final Clock clock;

    FarmGoals(JdbcClient jdbc, FarmRepository farms, FarmOwners owners, ProgressCalculator calculator, GameCatalog catalog,
              JsonMapper jsonMapper, Clock clock) {
        this.jdbc = jdbc;
        this.farms = farms;
        this.owners = owners;
        this.calculator = calculator;
        this.catalog = catalog;
        this.jsonMapper = jsonMapper;
        this.clock = clock;
    }

    /**
     * @param section  대시보드의 섹션: fish, cooking, museum, friends, shipping, crafting 또는 bundles. 숫자 목표는 count
     * @param itemId   그 섹션의 항목 id. 숫자 목표는 세는 것(money, fish …, {@link CountGoals#METRICS})
     * @param doneAt   달성한 것을 확인한 시각. 아직이면 null
     * @param doneDate 그때의 게임 속 날짜. 아직이면 null
     * @param target   숫자 목표가 도달할 숫자. 항목 목표는 null
     * @param title    직접 적은 목표(custom)의 내용. 다른 목표는 null
     */
    public record Goal(UUID id, long farmerId, String section, String itemId, Instant createdAt, Instant doneAt, GameDate doneDate,
                       Long target, String title) {}

    /** 정한 순서대로. */
    @Transactional(readOnly = true)
    public List<Goal> list(UUID farmId) {
        if (!farms.existsById(farmId)) {
            throw new FarmNotFoundException(farmId);
        }
        return goals(farmId);
    }

    private List<Goal> goals(UUID farmId) {
        return jdbc.sql("SELECT * FROM farm_goals WHERE farm_id = ? ORDER BY created_at, id").param(farmId)
                .query((rs, i) -> {
                    var doneAt = rs.getTimestamp("done_at");
                    return new Goal(rs.getObject("id", UUID.class), rs.getLong("farmer_id"), rs.getString("section"),
                            rs.getString("item_id"), rs.getTimestamp("created_at").toInstant(),
                            doneAt == null ? null : doneAt.toInstant(),
                            doneAt == null ? null : new GameDate(rs.getInt("done_year"), rs.getString("done_season"), rs.getInt("done_day")),
                            rs.getObject("target", Long.class), rs.getString("title"));
                }).list();
    }

    /**
     * 목표를 정한다. 이미 있으면 있는 것을 돌려준다. 숫자 목표는 세는 것마다 하나라서, 다른 숫자로 정하면 그 숫자로
     * 바꾸고 달성 기록을 지운다.
     *
     * @param target   숫자 목표가 도달할 숫자. 항목 목표면 무시한다
     * @param farmerId 브라우저가 보낸 농부 id. 자바스크립트의 숫자는 double이라 큰 id의 끝자리가 바뀌어 오므로
     *                 double로 비교한다
     */
    @Transactional
    public Goal add(UUID farmId, double farmerId, String section, String itemId, Long target, String ownerToken) {
        Farm farm = farms.findById(farmId).orElseThrow(() -> new FarmNotFoundException(farmId));
        owners.require(farmId, ownerToken);
        if (farm.getSnapshot() == null) {
            throw new InvalidGoalException("The farm has no data yet");
        }
        SaveProgress progress = calculator.calculate(jsonMapper.readValue(farm.getSnapshot(), FarmSnapshot.class));
        FarmerProgress farmer = progress.farmers().stream().filter(f -> (double) f.uniqueId() == farmerId).findFirst()
                .orElseThrow(() -> new InvalidGoalException("Unknown farmer"));
        if (itemId == null || itemId.isBlank()) {
            throw new InvalidGoalException("This cannot be a goal");
        }
        boolean count = section.equals(CountGoals.SECTION);
        Long goalTarget = count ? target : null;
        if (count) {
            Long value = CountGoals.METRICS.contains(itemId) ? CountGoals.value(itemId, progress, farmer) : null;
            if (value == null || target == null || target > CountGoals.max(itemId, progress, farmer)) {
                throw new InvalidGoalException("This cannot be a goal");
            }
        }
        Goal existing = find(farmId, farmer.uniqueId(), section, itemId);
        if (existing != null && Objects.equals(existing.target(), goalTarget)) {
            return existing;
        }
        Boolean done = count || exists(section, itemId) ? done(section, itemId, goalTarget, progress, farmer) : null;
        if (done == null || done) {
            throw new InvalidGoalException(done == null ? "This cannot be a goal" : "Already done");
        }
        if (existing != null) {
            jdbc.sql("""
                    UPDATE farm_goals SET target = ?, done_at = NULL, done_year = NULL, done_season = NULL, done_day = NULL
                    WHERE id = ?""")
                    .params(goalTarget, existing.id()).update();
            return find(farmId, farmer.uniqueId(), section, itemId);
        }
        requireRoom(farmId);
        // 동시에 두 번 눌러도 하나만 남는다.
        jdbc.sql("""
                INSERT INTO farm_goals (id, farm_id, farmer_id, section, item_id, created_at, target) VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT DO NOTHING""")
                .params(UUID.randomUUID(), farmId, farmer.uniqueId(), section, itemId, clock.instant().atOffset(ZoneOffset.UTC), goalTarget)
                .update();
        return find(farmId, farmer.uniqueId(), section, itemId);
    }

    private void requireRoom(UUID farmId) {
        if (jdbc.sql("SELECT count(*) FROM farm_goals WHERE farm_id = ?").param(farmId).query(Long.class).single() >= MAX_GOALS) {
            throw new InvalidGoalException("Too many goals");
        }
    }

    /**
     * 주인이 직접 적는 목표를 만든다. 게임이 확인할 수 없으니 {@link #setDone}으로 주인이 체크한다.
     *
     * @param farmerId {@link #add}와 같다
     */
    @Transactional
    public Goal addCustom(UUID farmId, double farmerId, String title, String ownerToken) {
        Farm farm = farms.findById(farmId).orElseThrow(() -> new FarmNotFoundException(farmId));
        owners.require(farmId, ownerToken);
        String text = title == null ? "" : title.strip().replaceAll("\\s+", " ");
        if (text.isEmpty() || text.length() > MAX_TITLE) {
            throw new InvalidGoalException("A goal needs a title of at most " + MAX_TITLE + " characters");
        }
        long farmer = snapshot(farm).farmers().stream().mapToLong(FarmSnapshot.FarmerData::uniqueId)
                .filter(id -> (double) id == farmerId).findFirst()
                .orElseThrow(() -> new InvalidGoalException("Unknown farmer"));
        requireRoom(farmId);
        UUID id = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO farm_goals (id, farm_id, farmer_id, section, item_id, created_at, title) VALUES (?, ?, ?, ?, ?, ?, ?)""")
                .params(id, farmId, farmer, CUSTOM, id.toString(), clock.instant().atOffset(ZoneOffset.UTC), text)
                .update();
        return byId(farmId, id);
    }

    /** 직접 적은 목표를 체크하거나 푼다. 체크하면 지금 시각과 농장의 게임 속 날짜를 남긴다. */
    @Transactional
    public Goal setDone(UUID farmId, UUID goalId, boolean done, String ownerToken) {
        Farm farm = farms.findById(farmId).orElseThrow(() -> new FarmNotFoundException(farmId));
        owners.require(farmId, ownerToken);
        Goal goal = byId(farmId, goalId);
        if (!goal.section().equals(CUSTOM)) {
            throw new InvalidGoalException("Only goals written by hand can be checked by hand");
        }
        if (done == (goal.doneAt() != null)) {
            return goal;
        }
        if (done) {
            GameDate date = snapshot(farm).date();
            jdbc.sql("UPDATE farm_goals SET done_at = ?, done_year = ?, done_season = ?, done_day = ? WHERE id = ?")
                    .params(clock.instant().atOffset(ZoneOffset.UTC), date.year(), date.season(), date.day(), goalId).update();
        } else {
            jdbc.sql("UPDATE farm_goals SET done_at = NULL, done_year = NULL, done_season = NULL, done_day = NULL WHERE id = ?")
                    .param(goalId).update();
        }
        return byId(farmId, goalId);
    }

    private FarmSnapshot snapshot(Farm farm) {
        if (farm.getSnapshot() == null) {
            throw new InvalidGoalException("The farm has no data yet");
        }
        return jsonMapper.readValue(farm.getSnapshot(), FarmSnapshot.class);
    }

    private Goal byId(UUID farmId, UUID goalId) {
        return goals(farmId).stream().filter(g -> g.id().equals(goalId)).findFirst().orElseThrow(GoalNotFoundException::new);
    }

    private Goal find(UUID farmId, long farmerId, String section, String itemId) {
        return goals(farmId).stream()
                .filter(g -> g.farmerId() == farmerId && g.section().equals(section) && g.itemId().equals(itemId))
                .findFirst().orElse(null);
    }

    @Transactional
    public void delete(UUID farmId, UUID goalId, String ownerToken) {
        owners.require(farmId, ownerToken);
        if (jdbc.sql("DELETE FROM farm_goals WHERE id = ? AND farm_id = ?").params(goalId, farmId).update() == 0) {
            throw new GoalNotFoundException();
        }
    }

    /**
     * 이 스냅샷으로 달성한 목표를 기록한다. 스냅샷을 저장한 트랜잭션 안에서 부른다. 목표는 덤이므로, 실패하면 로그를
     * 남기고 되돌릴 뿐 트랜잭션을 실패시키지 않는다.
     */
    void check(UUID farmId, FarmSnapshot snapshot) {
        jdbc.sql("SAVEPOINT farm_goals").update();
        try {
            List<Goal> open = goals(farmId).stream().filter(g -> g.doneAt() == null).toList();
            if (open.isEmpty()) {
                return;
            }
            SaveProgress progress = calculator.calculate(snapshot);
            for (Goal goal : open) {
                for (FarmerProgress farmer : progress.farmers()) {
                    if (farmer.uniqueId() == goal.farmerId()
                            && Boolean.TRUE.equals(done(goal.section(), goal.itemId(), goal.target(), progress, farmer))) {
                        GameDate date = snapshot.date();
                        jdbc.sql("UPDATE farm_goals SET done_at = ?, done_year = ?, done_season = ?, done_day = ? WHERE id = ?")
                                .params(clock.instant().atOffset(ZoneOffset.UTC), date.year(), date.season(), date.day(), goal.id())
                                .update();
                    }
                }
            }
        } catch (RuntimeException e) {
            log.error("Could not check the goals of farm {}", farmId, e);
            jdbc.sql("ROLLBACK TO SAVEPOINT farm_goals").update();
        }
    }

    /** 상세 페이지가 있는 항목인지. */
    private boolean exists(String section, String itemId) {
        String details = switch (section) {
            case "friends" -> "villagers";
            case "bundles" -> "bundleItems";
            case "fish", "cooking", "museum", "shipping", "crafting" -> section;
            default -> null;
        };
        return details != null && catalog.details().get(details).containsKey(itemId);
    }

    /** 달성했는지. 알 수 없거나 이 농장에서는 할 수 없으면 null. 화면의 goals.ts와 같은 규칙을 쓴다. */
    private static Boolean done(String section, String itemId, Long target, SaveProgress progress, FarmerProgress farmer) {
        return switch (section) {
            case CountGoals.SECTION -> {
                Long value = target == null ? null : CountGoals.value(itemId, progress, farmer);
                yield value == null ? null : value >= target;
            }
            case "fish" -> completed(farmer.fish(), itemId);
            case "cooking" -> completed(farmer.cooking().cooked(), itemId);
            case "museum" -> completed(progress.museum(), itemId);
            case "shipping" -> completed(farmer.shipping(), itemId);
            case "crafting" -> farmer.crafting() == null ? null : completed(farmer.crafting().crafted(), itemId);
            case "friends" -> farmer.friendships().stream()
                    .anyMatch(f -> f.villagerId().equals(itemId) && f.hearts() >= f.maxHearts());
            case "bundles" -> bundlesFilled(progress.communityCenter(), itemId);
            default -> null;
        };
    }

    private static Boolean completed(CollectionProgress collection, String itemId) {
        return collection == null ? null : collection.completedIds().contains(itemId);
    }

    /** 이 아이템이 필요한 모든 꾸러미에 넣었거나, 꾸러미가 이미 완료됐는지. */
    private static Boolean bundlesFilled(CommunityCenterProgress center, String itemId) {
        if (center == null || center.joja()) {
            return null;
        }
        List<Boolean> slots = center.rooms().stream().flatMap(room -> room.bundles().stream())
                .flatMap(bundle -> bundle.items().stream().filter(item -> item.id().equals(itemId))
                        .map(item -> item.donated() || bundle.complete()))
                .toList();
        return slots.isEmpty() ? null : !slots.contains(false);
    }
}
