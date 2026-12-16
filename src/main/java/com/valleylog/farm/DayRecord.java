package com.valleylog.farm;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import com.valleylog.progress.CollectionProgress;
import com.valleylog.progress.CommunityCenterProgress;
import com.valleylog.progress.SaveProgress;
import com.valleylog.progress.SaveProgress.FarmerProgress;

/**
 * 게임 속 하루가 끝났을 때(오늘이면 지금까지) 농장에 있던 것. {@code farm_days}에 JSON으로 저장한다.
 *
 * @param opening     그날을 처음 봤을 때의 총 수입. 보통 전날 밤 출하 대금이 들어온 뒤인 오전 6시다
 * @param openingTime {@code opening}의 게임 시각
 * @param time        그날 마지막 스냅샷의 게임 시각
 * @param earned      농장이 번 총액. 게임에서 플레이어들이 함께 쓴다
 * @param bundles     완료한 꾸러미 번호. 모르면 null
 */
record DayRecord(
        long opening,
        int openingTime,
        int time,
        long earned,
        List<String> museum,
        List<Integer> bundles,
        List<FarmerDay> farmers) {

    /** 세이브 파일은 밤사이에 쓰이고 오전 6시에 열린다. */
    static final int MORNING = 600;

    /**
     * @param crafting {@code shipping}, {@code levels}처럼 모르면 null
     * @param hearts   주민 id → 하트(주민의 일반 한도까지). 하트가 없는 주민은 뺀다
     * @param levels   기술 → 레벨
     */
    record FarmerDay(
            long id,
            long money,
            List<String> fish,
            List<String> cooking,
            List<String> crafting,
            List<String> shipping,
            Map<String, Integer> hearts,
            Map<String, Integer> levels) {}

    static DayRecord of(SaveProgress progress) {
        int time = progress.timeOfDay() == null ? MORNING : progress.timeOfDay();
        long earned = progress.farmers().stream().mapToLong(FarmerProgress::totalMoneyEarned).max().orElse(0);
        CommunityCenterProgress center = progress.communityCenter();
        return new DayRecord(earned, time, time, earned,
                progress.museum().completedIds(),
                center == null ? null : center.rooms().stream().flatMap(r -> r.bundles().stream())
                        .filter(CommunityCenterProgress.Bundle::complete).map(CommunityCenterProgress.Bundle::index).toList(),
                progress.farmers().stream().map(DayRecord::farmer).toList());
    }

    /** 같은 날의 더 새로운 상태. 하루를 처음부터 다시 시작하지 않았으면 그날의 시작값을 유지한다. */
    DayRecord after(DayRecord earlier) {
        boolean restarted = time < earlier.time || earned < earlier.opening;
        return restarted ? this
                : new DayRecord(earlier.opening, earlier.openingTime, time, earned, museum, bundles, farmers);
    }

    private static FarmerDay farmer(FarmerProgress f) {
        Map<String, Integer> hearts = new TreeMap<>();
        f.friendships().forEach(v -> {
            if (v.hearts() > 0) {
                hearts.put(v.villagerId(), Math.min(v.hearts(), v.maxHearts()));
            }
        });
        FarmSnapshot.Skills s = f.skills();
        return new FarmerDay(f.uniqueId(), f.money(),
                f.fish().completedIds(),
                f.cooking().cooked().completedIds(),
                f.crafting() == null ? null : f.crafting().crafted().completedIds(),
                ids(f.shipping()),
                hearts,
                s == null ? null : Map.of(
                        "farming", s.farming().level(), "fishing", s.fishing().level(), "foraging", s.foraging().level(),
                        "mining", s.mining().level(), "combat", s.combat().level()));
    }

    private static List<String> ids(CollectionProgress collection) {
        return collection == null ? null : collection.completedIds();
    }
}
