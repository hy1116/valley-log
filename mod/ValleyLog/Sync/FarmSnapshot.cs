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
        GoldenWalnutData? GoldenWalnuts = null);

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
    public sealed record InstalledMod(string Id, string Name, string Version, string? Author);

    public sealed record GameDate(int Year, string Season, int Day);

    /// <param name="FishCaught">Unqualified item id → number caught.</param>
    /// <param name="FriendshipPoints">Villager internal name → friendship points.</param>
    /// <param name="CookingRecipesKnown">Names of learned cooking recipes.</param>
    /// <param name="ItemsShipped">Unqualified item id → number shipped (the shipping collection).</param>
    /// <param name="CraftingRecipes">Learned crafting recipe name → times crafted.</param>
    /// <param name="MonstersKilled">Internal monster name → number killed (the Adventurer's Guild goals).</param>
    /// <param name="RecipesCooked">Unqualified dish id → times cooked.</param>
    /// <param name="Skills">Skill levels without food or equipment buffs.</param>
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
        IReadOnlyDictionary<string, int>? MonstersKilled = null);

    public sealed record Skills(Skill Farming, Skill Fishing, Skill Foraging, Skill Mining, Skill Combat, Skill Luck);

    /// <param name="Level">Base level (0–10).</param>
    /// <param name="Experience">Total experience points in the skill.</param>
    public sealed record Skill(int Level, int Experience);
}
