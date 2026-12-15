package com.valleylog.catalog;

import java.util.List;
import java.util.Map;

/**
 * A crop planted from seeds, with what the profit calculator needs.
 *
 * @param id                 unqualified seed id (the key of the game's Data/Crops)
 * @param name               English name of the harvest
 * @param harvestId          unqualified id of the harvested item
 * @param seasons            seasons it grows in outdoors (spring, summer, fall, winter)
 * @param phaseDays          days in each growth phase; their sum is the days from planting to the first harvest
 * @param regrowDays         days between harvests after the first, or 0 if the crop is harvested once
 * @param harvestMin         fewest items per harvest
 * @param harvestMax         most items per harvest
 * @param extraHarvestChance chance of each further extra item (repeated while it succeeds, at most 90%)
 * @param price              base sell price of the harvest
 * @param category           vegetable, fruit, flower or other: decides artisan goods and the Tiller bonus
 * @param trellis            grows on a trellis (cannot be walked through)
 * @param paddy              rice and taro grow faster next to water
 * @param seedPrices         shop id (SeedShop, Joja, Sandy, EggFestival) → seed price in gold
 */
public record Crop(
        String id,
        String name,
        String harvestId,
        List<String> seasons,
        List<Integer> phaseDays,
        int regrowDays,
        int harvestMin,
        int harvestMax,
        double extraHarvestChance,
        int price,
        String category,
        boolean trellis,
        boolean paddy,
        Map<String, Integer> seedPrices) implements CatalogEntry {}
