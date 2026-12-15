package com.valleylog.farm;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Full state of a farm at one moment, as sent by the SMAPI mod or read from a save file.
 * This is the wire format of {@code PUT /api/ingest/snapshot}.
 *
 * @param capturedAt   when the state was read in game; newer snapshots replace older ones.
 *                     Optional: the server time is used when missing.
 * @param smapiVersion SMAPI version of the sending game; null for save imports
 * @param mods         SMAPI mods installed on the host's game; null when unknown (save imports, or the
 *                     player turned sharing off)
 * @param installId    id of the mod download that sent this snapshot (shown in the SMAPI console)
 * @param communityCenter community center bundles of the save; null when unknown (older clients, 1.5 saves)
 * @param weather      valley weather today: sunny, rainy, greenRain, stormy, snowy or windy; null when unknown
 * @param timeOfDay    game time as the game counts it (1400 = 2pm, 2500 = 1am), on the hour; null for save imports
 * @param itemsOwned   objects held in inventories and storage chests: unqualified id → count per quality
 *                     (normal, silver, gold, iridium); null when unknown (save imports, older clients)
 * @param goldenWalnuts Ginger Island's golden walnuts; null when unknown (older clients and saves)
 * @param crops        crops planted on the farm, in the greenhouse and on the Ginger Island farm, grouped by crop and
 *                     state; null when unknown (older clients)
 * @param buildings    the farm's buildings, the host's farmhouse and Robin's town upgrades; null when unknown
 */
public record FarmSnapshot(
        Instant capturedAt,
        @Size(max = 32) String gameVersion,
        @Size(max = 100) String farmName,
        @NotNull @Valid GameDate date,
        @NotEmpty @Size(max = 16) List<@Valid FarmerData> farmers,
        @NotNull @Size(max = 500) Set<@NotBlank @Size(max = 64) String> museumDonations,
        @Size(max = 32) String smapiVersion,
        @Size(max = 1000) List<@Valid InstalledMod> mods,
        @Size(max = 32) String installId,
        @Valid CommunityCenterData communityCenter,
        @Size(max = 16) String weather,
        @Min(0) @Max(2600) Integer timeOfDay,
        @Size(max = 3000) Map<@Size(max = 64) String, @NotNull @Size(min = 4, max = 4) List<@NotNull @Min(0) Integer>> itemsOwned,
        @Valid GoldenWalnutData goldenWalnuts,
        @Size(max = 500) List<@NotNull @Valid PlantedCrop> crops,
        @Valid BuildingsData buildings) {

    /**
     * @param houseUpgradeLevel    the host's farmhouse: 0 to 3 (kitchen, nursery, cellar)
     * @param houseUpgradeDaysLeft days until the farmhouse upgrade being built is done; null when none
     * @param farm                 every building on the farm
     * @param pamHouse             Pam's house was built
     * @param shortcuts            the town shortcuts were built
     */
    public record BuildingsData(
            @Min(0) @Max(10) int houseUpgradeLevel,
            @Min(0) Integer houseUpgradeDaysLeft,
            @NotNull @Size(max = 300) List<@NotNull @Valid FarmBuildingState> farm,
            boolean pamHouse,
            boolean shortcuts) {}

    /**
     * @param type                 building type as saves name it, e.g. "Big Coop"; while being built, what it will be
     * @param constructionDaysLeft days until it is built; null when it stands
     * @param upgradeDaysLeft      days until the upgrade under way (to the type that upgrades this one) is done; null when none
     */
    public record FarmBuildingState(
            @NotBlank @Size(max = 64) String type,
            @Min(0) Integer constructionDaysLeft,
            @Min(0) Integer upgradeDaysLeft) {}

    /**
     * Tilled tiles with the same crop in the same state, in one location.
     *
     * @param location      Farm, Greenhouse or IslandWest (the Ginger Island farm)
     * @param seedId        unqualified seed id (the key of the game's Data/Crops)
     * @param harvestId     unqualified id of the harvest; null when unknown
     * @param name          harvest name in the player's language, so modded crops are readable; null for save imports
     * @param price         base sell price of the harvest; null for save imports
     * @param tiles         number of tiles
     * @param daysToHarvest days until it can be harvested if watered every day (0 = ready); null when dead
     * @param regrowDays    days between harvests after the first, or 0; null for save imports
     * @param fertilizer    unqualified fertilizer id ("368"), several joined by "|"; null when none
     * @param watered       watered today
     * @param dead          withered, e.g. out of season
     */
    public record PlantedCrop(
            @NotBlank @Size(max = 32) String location,
            @NotBlank @Size(max = 64) String seedId,
            @Size(max = 64) String harvestId,
            @Size(max = 100) String name,
            @Min(0) Integer price,
            @Min(1) int tiles,
            @Min(0) Integer daysToHarvest,
            @Min(0) Integer regrowDays,
            @Size(max = 64) String fertilizer,
            boolean watered,
            boolean dead) {}

    /**
     * Shared by all players.
     *
     * @param found        walnuts found so far (130 in the base game; mods can add more)
     * @param held         walnuts not spent yet
     * @param limitedDrops walnuts found so far from sources that give a limited number, e.g. "IslandFishing" → 3 (of 5)
     */
    public record GoldenWalnutData(
            @Min(0) @Max(1000) int found,
            @Min(0) @Max(1000) int held,
            @Size(max = 100) Map<@NotBlank @Size(max = 64) String, @NotNull @Min(0) Integer> limitedDrops) {}

    /**
     * Bundles as the save defines them: they can be remixed or changed by mods, so they are not in the catalog.
     *
     * @param bundleData     "Room/index" → "name/reward/id count quality .../color/required/sprite/display name"
     * @param bundleProgress bundle index → whether each item slot has been donated
     * @param itemNames      item id → display name in the player's language; null for save imports
     * @param joja           whether the player took the Joja route instead
     */
    public record CommunityCenterData(
            @NotNull @Size(max = 200) Map<@NotBlank @Size(max = 100) String, @NotNull @Size(max = 2000) String> bundleData,
            @NotNull @Size(max = 200) Map<@NotBlank @Size(max = 32) String, @NotNull @Size(max = 100) List<@NotNull Boolean>> bundleProgress,
            @Size(max = 1000) Map<@Size(max = 100) String, @Size(max = 100) String> itemNames,
            boolean joja) {}

    /** @param nexusId number of its Nexus Mods page; null when unknown or sent by a mod before 1.5.0 */
    public record InstalledMod(
            @NotBlank @Size(max = 200) String id,
            @Size(max = 200) String name,
            @Size(max = 50) String version,
            @Size(max = 200) String author,
            @Min(1) Integer nexusId) {

        InstalledMod withNexusId(Integer nexusId) {
            return new InstalledMod(id, name, version, author, nexusId);
        }
    }

    public record GameDate(@Min(1) int year, @NotBlank @Size(max = 16) String season, @Min(1) @Max(28) int day) {}

    /**
     * @param fishCaught           unqualified item id → number caught
     * @param friendshipPoints     villager internal name → friendship points (250 per heart)
     * @param cookingRecipesKnown  names of learned cooking recipes; null when unknown (older clients)
     * @param recipesCooked        unqualified dish id → times cooked; null when unknown (older clients)
     * @param skills               base skill levels (without buffs); null when unknown (older clients)
 * @param itemsShipped         unqualified item id → number shipped; null when unknown (older clients)
 * @param craftingRecipes      learned crafting recipe name → times crafted; null when unknown (older clients)
 * @param monstersKilled       internal monster name → number killed; null when unknown (older clients)
     * @param professions          profession ids the game uses (1 Tiller, 4 Artisan, 5 Agriculturist …); null when unknown
     */
    public record FarmerData(
            long uniqueId,
            @NotBlank @Size(max = 100) String name,
            boolean host,
            long money,
            long totalMoneyEarned,
            @NotNull @Size(max = 1000) Map<@Size(max = 64) String, Integer> fishCaught,
            @NotNull @Size(max = 1000) Map<@Size(max = 64) String, Integer> friendshipPoints,
            @Size(max = 1000) List<@Size(max = 100) String> cookingRecipesKnown,
            @Size(max = 1000) Map<@Size(max = 64) String, Integer> recipesCooked,
            @Valid Skills skills,
            @Size(max = 3000) Map<@Size(max = 64) String, Integer> itemsShipped,
            @Size(max = 1000) Map<@Size(max = 100) String, Integer> craftingRecipes,
            @Size(max = 1000) Map<@Size(max = 64) String, Integer> monstersKilled,
            @Size(max = 100) List<@NotNull Integer> professions) {}

    public record Skills(
            @NotNull @Valid Skill farming,
            @NotNull @Valid Skill fishing,
            @NotNull @Valid Skill foraging,
            @NotNull @Valid Skill mining,
            @NotNull @Valid Skill combat,
            @NotNull @Valid Skill luck) {}

    /** @param experience total experience points in the skill */
    public record Skill(@Min(0) @Max(100) int level, @Min(0) int experience) {}

    public FarmSnapshot withCapturedAt(Instant time) {
        return new FarmSnapshot(time, gameVersion, farmName, date, farmers, museumDonations, smapiVersion, mods, installId,
                communityCenter, weather, timeOfDay, itemsOwned, goldenWalnuts, crops, buildings);
    }
}
