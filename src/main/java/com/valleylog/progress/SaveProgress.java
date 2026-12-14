package com.valleylog.progress;

import java.util.List;

import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.farm.FarmSnapshot.Skills;

/** Progress of a whole save. Museum donations are shared by all farmers; the rest is per farmer. */
public record SaveProgress(
        String gameVersion,
        String farmName,
        GameDate date,
        CollectionProgress museum,
        List<FarmerProgress> farmers,
        /* Shared by all farmers; null when the data came from an older mod version or a 1.5 save. */
        CommunityCenterProgress communityCenter) {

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
            Skills skills) {}

    /**
     * @param cooked   dishes cooked at least once (this is what counts for Gourmet Chef)
     * @param knownIds catalog ids of recipes learned but not necessarily cooked
     */
    public record CookingProgress(CollectionProgress cooked, List<String> knownIds) {}

    public record Friendship(String villagerId, String name, int points, int hearts, int maxHearts) {}
}
