using System;
using System.Collections.Generic;

namespace ValleyLog.Sync
{
    // Wire format of PUT /api/ingest/snapshot (com.valleylog.farm.FarmSnapshot on the server).

    public sealed record FarmSnapshot(
        DateTimeOffset? CapturedAt,
        string? GameVersion,
        string? FarmName,
        GameDate Date,
        IReadOnlyList<FarmerData> Farmers,
        IReadOnlyList<string> MuseumDonations,
        string? SmapiVersion = null,
        IReadOnlyList<InstalledMod>? Mods = null,
        string? InstallId = null,
        CommunityCenterData? CommunityCenter = null,
        string? Weather = null,
        int? TimeOfDay = null,
        IReadOnlyDictionary<string, IReadOnlyList<int>>? ItemsOwned = null,
        GoldenWalnutData? GoldenWalnuts = null,
        IReadOnlyList<PlantedCrop>? Crops = null,
        BuildingsData? Buildings = null);

    /// <summary>Robin's work: the farm's buildings, the host's farmhouse and the town upgrades.</summary>
    /// <param name="HouseUpgradeLevel">The host's farmhouse: 0 to 3 (kitchen, nursery, cellar).</param>
    /// <param name="HouseUpgradeDaysLeft">Days until the farmhouse upgrade being built is done; null when none.</param>
    /// <param name="Farm">Every building on the farm.</param>
    /// <param name="PamHouse">Pam's house was built.</param>
    /// <param name="Shortcuts">The town shortcuts were built.</param>
    public sealed record BuildingsData(
        int HouseUpgradeLevel,
        int? HouseUpgradeDaysLeft,
        IReadOnlyList<FarmBuilding> Farm,
        bool PamHouse,
        bool Shortcuts);

    /// <param name="Type">Building type as saves name it, e.g. "Big Coop"; while it is being built, what it will be.</param>
    /// <param name="ConstructionDaysLeft">Days until it is built; null when it stands.</param>
    /// <param name="UpgradeDaysLeft">Days until the upgrade under way (to the building that upgrades this type) is done; null when none.</param>
    public sealed record FarmBuilding(string Type, int? ConstructionDaysLeft = null, int? UpgradeDaysLeft = null);

    /// <summary>
    /// Tilled tiles with the same crop in the same state, in one location.
    /// </summary>
    /// <param name="Location">Farm, Greenhouse or IslandWest (the Ginger Island farm).</param>
    /// <param name="SeedId">Unqualified seed id (the key of Data/Crops).</param>
    /// <param name="HarvestId">Unqualified id of the harvest.</param>
    /// <param name="Name">Harvest name in the game's language, so modded crops have a readable name.</param>
    /// <param name="Price">Base sell price of the harvest.</param>
    /// <param name="Tiles">Number of tiles.</param>
    /// <param name="DaysToHarvest">Days until it can be harvested if watered every day (0 = ready); null when dead.</param>
    /// <param name="RegrowDays">Days between harvests after the first, or 0.</param>
    /// <param name="Fertilizer">Unqualified fertilizer id(s), e.g. "368"; null when none.</param>
    /// <param name="Watered">Watered today.</param>
    /// <param name="Dead">Withered (e.g. out of season).</param>
    public sealed record PlantedCrop(
        string Location,
        string SeedId,
        string? HarvestId,
        string? Name,
        int? Price,
        int Tiles,
        int? DaysToHarvest,
        int RegrowDays,
        string? Fertilizer,
        bool Watered,
        bool Dead);

    /// <summary>Ginger Island's golden walnuts, shared by all players.</summary>
    /// <param name="Found">Walnuts found so far (130 in the base game).</param>
    /// <param name="Held">Walnuts not spent yet.</param>
    /// <param name="LimitedDrops">Walnuts found so far from sources that give a limited number (e.g. "IslandFishing" → 3 of 5).</param>
    public sealed record GoldenWalnutData(int Found, int Held, IReadOnlyDictionary<string, int> LimitedDrops);

    /// <summary>
    /// Community center bundles of this save, which can be remixed or changed by mods.
    /// </summary>
    /// <param name="BundleData">"Room/index" → bundle definition, as the game stores it.</param>
    /// <param name="BundleProgress">Bundle index → whether each item slot has been donated.</param>
    /// <param name="ItemNames">Unqualified item id → display name in the game's language, for every bundle item.</param>
    /// <param name="Joja">Whether the player bought a Joja membership (bundles are replaced by Joja projects).</param>
    public sealed record CommunityCenterData(
        IReadOnlyDictionary<string, string> BundleData,
        IReadOnlyDictionary<string, IReadOnlyList<bool>> BundleProgress,
        IReadOnlyDictionary<string, string> ItemNames,
        bool Joja);

    /// <summary>A SMAPI mod installed on the sending (host) player's game.</summary>
    /// <param name="NexusId">Number of its Nexus Mods page, or null if its manifest names none.</param>
    public sealed record InstalledMod(string Id, string Name, string Version, string? Author, int? NexusId = null);

    public sealed record GameDate(int Year, string Season, int Day);

    /// <param name="FishCaught">Unqualified item id → number caught.</param>
    /// <param name="FriendshipPoints">Villager internal name → friendship points.</param>
    /// <param name="CookingRecipesKnown">Names of learned cooking recipes.</param>
    /// <param name="ItemsShipped">Unqualified item id → number shipped (the shipping collection).</param>
    /// <param name="CraftingRecipes">Learned crafting recipe name → times crafted.</param>
    /// <param name="MonstersKilled">Internal monster name → number killed (the Adventurer's Guild goals).</param>
    /// <param name="RecipesCooked">Unqualified dish id → times cooked.</param>
    /// <param name="Skills">Skill levels without food or equipment buffs.</param>
    /// <param name="Professions">Profession ids the game uses (1 Tiller, 4 Artisan, 5 Agriculturist, …).</param>
    public sealed record FarmerData(
        long UniqueId,
        string Name,
        bool Host,
        long Money,
        long TotalMoneyEarned,
        IReadOnlyDictionary<string, int> FishCaught,
        IReadOnlyDictionary<string, int> FriendshipPoints,
        IReadOnlyList<string>? CookingRecipesKnown = null,
        IReadOnlyDictionary<string, int>? RecipesCooked = null,
        Skills? Skills = null,
        IReadOnlyDictionary<string, int>? ItemsShipped = null,
        IReadOnlyDictionary<string, int>? CraftingRecipes = null,
        IReadOnlyDictionary<string, int>? MonstersKilled = null,
        IReadOnlyList<int>? Professions = null);

    public sealed record Skills(Skill Farming, Skill Fishing, Skill Foraging, Skill Mining, Skill Combat, Skill Luck);

    /// <param name="Level">Base level (0–10).</param>
    /// <param name="Experience">Total experience points in the skill.</param>
    public sealed record Skill(int Level, int Experience);
}
