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
 * 세이브의 게임 속 하루마다 기록을 하나씩 둔다. 플레이어가 이전 날로 돌아가도 아무것도 지우지 않는다.
 * 버려진 날의 기록은 읽을 때 빼고, 그날을 다시 플레이하면 덮어쓴다.
 */
@Component
class FarmHistory {

    private static final Logger log = LoggerFactory.getLogger(FarmHistory.class);

    private static final List<String> SEASONS = List.of("spring", "summer", "fall", "winter");
    private static final int DAYS_PER_SEASON = 28;
    /** 이보다 뒤의 날은 기록하지 않아서, 농장 하나가 저장할 수 있는 양에 한도가 생긴다. */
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
     * 스냅샷의 날을 기록한다. 스냅샷을 저장한 트랜잭션 안에서 부른다. 그 트랜잭션이 농장을 잠그고 있어서 같은 날이
     * 동시에 두 번 쓰이지 않는다. 차트는 덤이므로, 실패하면 로그를 남기고 되돌릴 뿐 트랜잭션을 실패시키지 않는다.
     *
     * <p>모드는 몇 초마다 보내므로, 같은 날이 이어질 뿐이면 아무것도 쓰지 않는다. 그날의 시작값은 첫 스냅샷이 남기고,
     * 끝난 날의 마지막 상태는 날이 바뀔 때 {@code previous}로 남긴다. 진행 중인 오늘은 {@link #view}가 지금 스냅샷으로 채운다.
     *
     * @param previous 이번에 바뀌기 전의 스냅샷 또는 null. 날짜 기록이 생기기 전의 농장은 여기서 시작한다.
     */
    void record(UUID farmId, FarmSnapshot previous, FarmSnapshot snapshot) {
        if (previous != null && sameDayGoesOn(previous, snapshot)) {
            return;
        }
        jdbc.sql("SAVEPOINT farm_history").update();
        try {
            if (previous != null && (isEmpty(farmId) || !sameDay(previous, snapshot))) {
                store(farmId, previous);
            }
            store(farmId, snapshot);
        } catch (RuntimeException e) {
            log.error("Could not record the day of farm {}", farmId, e);
            jdbc.sql("ROLLBACK TO SAVEPOINT farm_history").update();
        }
    }

    /** 같은 세이브의 같은 날을 처음부터 다시 시작하지 않고 이어서 하고 있다. {@link DayRecord#after}와 같은 기준이다. */
    static boolean sameDayGoesOn(FarmSnapshot previous, FarmSnapshot snapshot) {
        return sameDay(previous, snapshot)
                && time(snapshot) >= time(previous)
                && earned(snapshot) >= earned(previous);
    }

    private static boolean sameDay(FarmSnapshot a, FarmSnapshot b) {
        return saveId(a) == saveId(b) && dayIndex(a.date()) == dayIndex(b.date());
    }

    private static int time(FarmSnapshot snapshot) {
        return snapshot.timeOfDay() == null ? DayRecord.MORNING : snapshot.timeOfDay();
    }

    private static long earned(FarmSnapshot snapshot) {
        return snapshot.farmers().stream().mapToLong(FarmerData::totalMoneyEarned).max().orElse(0);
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

    /** 이 스냅샷에 이르기까지의 날들. */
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
        DayRecord now = DayRecord.of(calculator.calculate(current));
        if (stored.isEmpty()) {
            stored = List.of(new StoredDay(today, now));
        } else if (stored.getLast().day() == today) {
            // 오늘 기록에는 그날의 시작만 있을 수 있다. 지금까지 한 것은 지금 스냅샷에서 가져온다.
            stored = new ArrayList<>(stored);
            stored.set(stored.size() - 1, new StoredDay(today, now.after(stored.getLast().state())));
        }
        return compare(withoutAbandoned(stored));
    }

    /** 총 수입은 줄지 않는다. 그래서 더 많이 번 이전 날은 플레이어가 되돌아가며 버린 흐름의 것이다. */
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

    /** 어느 한쪽이라도 모르면 새로 한 것으로 세지 않는다. */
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
