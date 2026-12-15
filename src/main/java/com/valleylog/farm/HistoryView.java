package com.valleylog.farm;

import java.util.List;
import java.util.Map;

/** A farm's growth by in-game day, oldest first. Days the mod did not run are missing. */
public record HistoryView(List<Day> days) {

    /**
     * @param day        days since spring 1 of year 1, which is 0
     * @param earned     total earned by the farm so far
     * @param income     earned from this day until the next recorded one, or until now; null when the first day was
     *                   only seen from later on
     * @param incomeDays days {@code income} covers: more than 1 when the following days are missing
     * @param museum     number of items donated
     * @param bundles    number of bundles completed; null when unknown
     * @param newMuseum  ids donated since the previous record, like the other "new" fields
     * @param newBundles indexes of bundles completed
     */
    public record Day(
            int day,
            long earned,
            Long income,
            int incomeDays,
            int museum,
            Integer bundles,
            List<String> newMuseum,
            List<Integer> newBundles,
            List<FarmerDay> farmers) {}

    /**
     * @param uniqueId     the farmer's id in the game
     * @param crafting     null when unknown, like {@code shipping}
     * @param hearts       hearts over all villagers
     * @param heartChanges villager id → hearts, for those that changed since the previous record; all in the first one
     * @param first        nothing earlier to compare with, so nothing is "new"
     * @param newLevels    skill → level reached
     */
    public record FarmerDay(
            long uniqueId,
            long money,
            int fish,
            int cooking,
            Integer crafting,
            Integer shipping,
            int hearts,
            Map<String, Integer> heartChanges,
            boolean first,
            List<String> newFish,
            List<String> newCooking,
            List<String> newCrafting,
            List<String> newShipping,
            Map<String, Integer> newLevels) {}
}
