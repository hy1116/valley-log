package com.valleylog.farm;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.HashSet;
import java.util.TreeMap;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import com.valleylog.farm.FarmSnapshot.FarmerData;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.progress.ProgressCalculator;

import tools.jackson.databind.json.JsonMapper;

/**
 * Keeps one record per in-game day of a save. Nothing is deleted when a player goes back to an earlier day: records of
 * the abandoned days are left out when reading, and written over once those days are played again.
 */
@Component
class FarmHistory {

    private static final Logger log = LoggerFactory.getLogger(FarmHistory.class);

    private static final List<String> SEASONS = List.of("spring", "summer", "fall", "winter");
    private static final int DAYS_PER_SEASON = 28;
    /** Later days are not recorded, which bounds what one farm can store. */
    static final int MAX_DAY = 50 * 4 * DAYS_PER_SEASON;
    static final int MAX_RECORDS = 2 * MAX_DAY;

    private final JdbcClient jdbc;
    private final ProgressCalculator calculator;
    private final JsonMapper jsonMapper;

    FarmHistory(JdbcClient jdbc, ProgressCalculator calculator, JsonMapper jsonMapper) {
        this.jdbc = jdbc;
        this.calculator = calculator;
        this.jsonMapper = jsonMapper;
    }

    record StoredDay(int day, DayRecord state) {}

    private boolean isEmpty(UUID farmId) {
        return jdbc.sql("SELECT NOT EXISTS (SELECT 1 FROM farm_days WHERE farm_id = ?)").param(farmId)
                .query(Boolean.class).single();
    }

    /**
     * Records the day of a snapshot. Call it in the transaction that stored the snapshot: its lock on the farm keeps
     * days from being written twice at once. The charts are an extra, so a failure is logged and undone without
     * failing that transaction.
     *
     * @param previous the snapshot it replaced, or null. Farms from before days were recorded start with it.
     */
    void record(UUID farmId, FarmSnapshot previous, FarmSnapshot snapshot) {
        jdbc.sql("SAVEPOINT farm_history").update();
        try {
            if (previous != null && isEmpty(farmId)) {
                store(farmId, previous);
            }
            store(farmId, snapshot);
        } catch (RuntimeException e) {
            log.error("Could not record the day of farm {}", farmId, e);
            jdbc.sql("ROLLBACK TO SAVEPOINT farm_history").update();
        }
    }

    private void store(UUID farmId, FarmSnapshot snapshot) {
        int day = dayIndex(snapshot.date());
        if (day < 0) {
            return;
        }
        long saveId = saveId(snapshot);
        DayRecord now = DayRecord.of(calculator.calculate(snapshot));
        DayRecord earlier = jdbc.sql("SELECT record FROM farm_days WHERE farm_id = ? AND save_id = ? AND day = ?")
                .params(farmId, saveId, day).query(String.class).optional().map(this::read).orElse(null);
        if (earlier == null && count(farmId) >= MAX_RECORDS) {
            return;
        }
        jdbc.sql("""
                INSERT INTO farm_days (farm_id, save_id, day, captured_at, record)
                VALUES (:farm, :save, :day, :capturedAt, CAST(:record AS jsonb))
                ON CONFLICT (farm_id, save_id, day)
                DO UPDATE SET captured_at = EXCLUDED.captured_at, record = EXCLUDED.record
                """)
                .param("farm", farmId).param("save", saveId).param("day", day)
                .param("capturedAt", capturedAt(snapshot).atOffset(ZoneOffset.UTC))
                .param("record", jsonMapper.writeValueAsString(earlier == null ? now : now.after(earlier)))
                .update();
    }

    /** The days that led to a snapshot. */
    HistoryView view(UUID farmId, FarmSnapshot current) {
        int today = dayIndex(current.date());
        if (today < 0) {
            return new HistoryView(List.of());
        }
        List<StoredDay> stored = jdbc.sql("""
                SELECT day, record FROM farm_days WHERE farm_id = ? AND save_id = ? AND day <= ? ORDER BY day
                """)
                .params(farmId, saveId(current), today)
                .query((rs, i) -> new StoredDay(rs.getInt("day"), read(rs.getString("record")))).list();
        if (stored.isEmpty()) {
            stored = List.of(new StoredDay(today, DayRecord.of(calculator.calculate(current))));
        }
        return compare(withoutAbandoned(stored));
    }

    /** The total earned never goes down, so an earlier day with more is from a time line the player went back from. */
    static List<StoredDay> withoutAbandoned(List<StoredDay> days) {
        List<StoredDay> kept = new ArrayList<>();
        long limit = Long.MAX_VALUE;
        for (StoredDay day : days.reversed()) {
            if (day.state().earned() <= limit) {
                kept.add(day);
                limit = day.state().opening();
            }
        }
        Collections.reverse(kept);
        return kept;
    }

    static HistoryView compare(List<StoredDay> days) {
        List<HistoryView.Day> result = new ArrayList<>();
        for (int i = 0; i < days.size(); i++) {
            StoredDay day = days.get(i);
            DayRecord state = day.state();
            DayRecord previous = i == 0 ? null : days.get(i - 1).state();
            StoredDay next = i + 1 < days.size() ? days.get(i + 1) : null;
            boolean openingMissed = previous == null && state.openingTime() > DayRecord.MORNING;
            long income = (next == null ? state.earned() : next.state().opening()) - state.opening();
            result.add(new HistoryView.Day(
                    day.day(),
                    state.earned(),
                    openingMissed ? null : income,
                    next == null ? 1 : next.day() - day.day(),
                    state.museum().size(),
                    state.bundles() == null ? null : state.bundles().size(),
                    added(previous == null ? null : previous.museum(), state.museum()),
                    added(previous == null ? null : previous.bundles(), state.bundles()),
                    state.farmers().stream().map(f -> farmer(previous, f)).toList()));
        }
        return new HistoryView(result);
    }

    private static HistoryView.FarmerDay farmer(DayRecord previousDay, DayRecord.FarmerDay now) {
        DayRecord.FarmerDay before = previousDay == null ? null
                : previousDay.farmers().stream().filter(f -> f.id() == now.id()).findFirst().orElse(null);
        Map<String, Integer> heartsBefore = before == null ? Map.of() : before.hearts();
        Map<String, Integer> heartChanges = new TreeMap<>();
        now.hearts().forEach((villager, hearts) -> {
            if (!hearts.equals(heartsBefore.get(villager))) {
                heartChanges.put(villager, hearts);
            }
        });
        heartsBefore.keySet().stream().filter(v -> !now.hearts().containsKey(v)).forEach(v -> heartChanges.put(v, 0));

        Map<String, Integer> newLevels = new TreeMap<>();
        if (before != null && before.levels() != null && now.levels() != null) {
            now.levels().forEach((skill, level) -> {
                if (level > before.levels().getOrDefault(skill, 0)) {
                    newLevels.put(skill, level);
                }
            });
        }
        return new HistoryView.FarmerDay(
                now.id(),
                now.money(),
                now.fish().size(),
                now.cooking().size(),
                now.crafting() == null ? null : now.crafting().size(),
                now.shipping() == null ? null : now.shipping().size(),
                now.hearts().values().stream().mapToInt(Integer::intValue).sum(),
                heartChanges,
                before == null,
                added(before == null ? null : before.fish(), now.fish()),
                added(before == null ? null : before.cooking(), now.cooking()),
                added(before == null ? null : before.crafting(), now.crafting()),
                added(before == null ? null : before.shipping(), now.shipping()),
                newLevels);
    }

    /** Nothing counts as new when either side is unknown. */
    private static <T> List<T> added(Collection<T> before, Collection<T> now) {
        if (before == null || now == null) {
            return List.of();
        }
        Set<T> known = new HashSet<>(before);
        return now.stream().filter(id -> !known.contains(id)).toList();
    }

    static int dayIndex(GameDate date) {
        int season = SEASONS.indexOf(date.season());
        long day = ((date.year() - 1L) * SEASONS.size() + season) * DAYS_PER_SEASON + date.day() - 1;
        return season < 0 || day >= MAX_DAY ? -1 : (int) day;
    }

    private static long saveId(FarmSnapshot snapshot) {
        return snapshot.farmers().stream().filter(FarmerData::host).findFirst()
                .orElse(snapshot.farmers().getFirst()).uniqueId();
    }

    private static Instant capturedAt(FarmSnapshot snapshot) {
        return snapshot.capturedAt() == null ? Instant.EPOCH : snapshot.capturedAt();
    }

    private int count(UUID farmId) {
        return jdbc.sql("SELECT count(*) FROM farm_days WHERE farm_id = ?").param(farmId).query(Integer.class).single();
    }

    private DayRecord read(String json) {
        return jsonMapper.readValue(json, DayRecord.class);
    }
}
