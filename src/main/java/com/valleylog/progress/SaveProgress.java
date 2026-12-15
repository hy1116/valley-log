package com.valleylog.progress;

import java.util.List;
import java.util.Map;

import com.valleylog.farm.FarmSnapshot.BuildingsData;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.farm.FarmSnapshot.GoldenWalnutData;
import com.valleylog.farm.FarmSnapshot.PlantedCrop;
import com.valleylog.farm.FarmSnapshot.Skills;

/** Progress of a whole save. Museum donations are shared by all farmers; the rest is per farmer. */
public record SaveProgress(
        String gameVersion,
        String farmName,
        GameDate date,
        CollectionProgress museum,
        List<FarmerProgress> farmers,
        /* Shared by all farmers; null when the data came from an older mod version or a 1.5 save. */
        CommunityCenterProgress communityCenter,
        /* Valley weather today (sunny, rainy, greenRain, stormy, snowy, windy); null when unknown. */
        String weather,
        /* Game time on the hour (1400 = 2pm); null for save imports. */
        Integer timeOfDay,
        /* Objects held in inventories and chests: id → count per quality (normal, silver, gold, iridium); null when unknown. */
        Map<String, List<Integer>> itemsOwned,
        /* Ginger Island's golden walnuts, shared by all farmers; null when unknown. */
        GoldenWalnutData goldenWalnuts,
        /* Planted crops grouped by crop and state, shared by all farmers; null when unknown. */
        List<PlantedCrop> crops,
        /* The farm's buildings and Robin's upgrades; null when unknown. */
        BuildingsData buildings) {

    public record FarmerProgress(
            long uniqueId,
            String name,
            boolean host,
            long money,
            long totalMoneyEarned,
            CollectionProgress fish,
            List<Friendship> friendships,
            CookingProgress cooking,
            /** Null when the data came from an older mod version. */
            Skills skills,
            /** Items shipped at least once; null when the data came from an older mod version. */
            CollectionProgress shipping,
            /** Recipes crafted at least once (what perfection counts); null when unknown. */
            CraftingProgress crafting,
            /** Adventurer's Guild goals in catalog order; null when unknown. */
            List<MonsterGoalProgress> monsterGoals,
            /** Profession ids (1 Tiller, 4 Artisan, 5 Agriculturist …); null when unknown. */
            List<Integer> professions) {}

    /** @param knownIds recipes learned, crafted or not */
    public record CraftingProgress(CollectionProgress crafted, List<String> knownIds) {}

    /** @param kills kills of the goal's monsters so far */
    public record MonsterGoalProgress(String id, int kills, int count, boolean complete) {}

    /**
     * @param cooked   dishes cooked at least once (this is what counts for Gourmet Chef)
     * @param knownIds catalog ids of recipes learned but not necessarily cooked
     */
    public record CookingProgress(CollectionProgress cooked, List<String> knownIds) {}

    public record Friendship(String villagerId, String name, int points, int hearts, int maxHearts) {}
}
