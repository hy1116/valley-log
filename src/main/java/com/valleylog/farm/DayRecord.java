package com.valleylog.farm;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import com.valleylog.progress.CollectionProgress;
import com.valleylog.progress.CommunityCenterProgress;
import com.valleylog.progress.SaveProgress;
import com.valleylog.progress.SaveProgress.FarmerProgress;

/**
 * What a farm had at the end of an in-game day (so far, for today), stored as JSON in {@code farm_days}.
 *
 * @param opening     total earned when the day was first seen; normally at 6am, after last night's shipping was paid
 * @param openingTime game time of {@code opening}
 * @param time        game time of the latest snapshot of the day
 * @param earned      total earned by the farm: the game shares it between players
 * @param bundles     indexes of completed bundles; null when unknown
 */
record DayRecord(
        long opening,
        int openingTime,
        int time,
        long earned,
        List<String> museum,
        List<Integer> bundles,
        List<FarmerDay> farmers) {

    /** Save files are written overnight and open at 6am. */
    static final int MORNING = 600;

    /**
     * @param crafting null when unknown, like {@code shipping} and {@code levels}
     * @param hearts   villager id → hearts, up to the villager's normal cap; villagers without hearts are left out
     * @param levels   skill → level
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

    /** This newer state of the same day, with the day's opening kept unless the day was started over. */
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
