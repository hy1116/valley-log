package com.valleylog.save;

import java.util.List;
import java.util.Map;
import java.util.Set;

/** Raw facts read from a save file, before they are compared with the game catalog. */
public record ParsedSave(
        String gameVersion,
        String farmName,
        GameDate date,
        List<FarmerData> farmers,
        Set<String> museumDonations) {

    public record GameDate(int year, String season, int day) {}

    /**
     * @param fishCaught      unqualified item id → number caught
     * @param friendshipPoints villager internal name → friendship points (250 per heart)
     */
    public record FarmerData(
            long uniqueId,
            String name,
            boolean host,
            long money,
            long totalMoneyEarned,
            Map<String, Integer> fishCaught,
            Map<String, Integer> friendshipPoints) {}
}
