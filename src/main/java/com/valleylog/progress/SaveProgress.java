package com.valleylog.progress;

import java.util.List;

import com.valleylog.farm.FarmSnapshot.GameDate;

/** Progress of a whole save. Museum donations are shared by all farmers; the rest is per farmer. */
public record SaveProgress(
        String gameVersion,
        String farmName,
        GameDate date,
        CollectionProgress museum,
        List<FarmerProgress> farmers) {

    public record FarmerProgress(
            long uniqueId,
            String name,
            boolean host,
            long money,
            long totalMoneyEarned,
            CollectionProgress fish,
            List<Friendship> friendships) {}

    public record Friendship(String villagerId, String name, int points, int hearts, int maxHearts) {}
}
