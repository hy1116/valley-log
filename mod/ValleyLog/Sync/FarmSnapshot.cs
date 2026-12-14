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
        string? InstallId = null);

    /// <summary>A SMAPI mod installed on the sending (host) player's game.</summary>
    public sealed record InstalledMod(string Id, string Name, string Version, string? Author);

    public sealed record GameDate(int Year, string Season, int Day);

    /// <param name="FishCaught">Unqualified item id → number caught.</param>
    /// <param name="FriendshipPoints">Villager internal name → friendship points.</param>
    /// <param name="CookingRecipesKnown">Names of learned cooking recipes.</param>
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
        Skills? Skills = null);

    public sealed record Skills(Skill Farming, Skill Fishing, Skill Foraging, Skill Mining, Skill Combat, Skill Luck);

    /// <param name="Level">Base level (0–10).</param>
    /// <param name="Experience">Total experience points in the skill.</param>
    public sealed record Skill(int Level, int Experience);
}
