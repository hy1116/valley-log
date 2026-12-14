using System;
using System.Collections.Generic;
using System.Linq;
using StardewModdingAPI;
using StardewValley;
using StardewValley.Locations;
using ValleyLog.Sync;

namespace ValleyLog
{
    /// <summary>Reads the current game state. Must run on the game thread.</summary>
    internal static class SnapshotBuilder
    {
        private const string MuseumLocation = "ArchaeologyHouse";

        /// <param name="modRegistry">Installed mods to include, or null to leave the mod list out.</param>
        public static FarmSnapshot Build(IModRegistry? modRegistry, string? installId)
        {
            // Includes offline farmhands; unclaimed cabins have a farmhand without a name.
            List<FarmerData> farmers = Game1.getAllFarmers()
                .Where(f => !string.IsNullOrWhiteSpace(f.Name))
                .OrderByDescending(f => f.IsMainPlayer)
                .ThenBy(f => f.UniqueMultiplayerID)
                .Select(ToFarmerData)
                .ToList();

            return SnapshotLimits.Apply(new FarmSnapshot(
                CapturedAt: DateTimeOffset.UtcNow,
                GameVersion: Game1.version,
                FarmName: Game1.player.farmName.Value,
                Date: new GameDate(Game1.year, Game1.currentSeason, Game1.dayOfMonth),
                Farmers: farmers,
                MuseumDonations: ReadMuseumDonations(),
                SmapiVersion: Constants.ApiVersion.ToString(),
                Mods: modRegistry == null ? null : ReadMods(modRegistry),
                InstallId: string.IsNullOrWhiteSpace(installId) ? null : installId));
        }

        private static IReadOnlyList<InstalledMod> ReadMods(IModRegistry registry)
        {
            return registry.GetAll()
                .Select(mod => mod.Manifest)
                .Select(m => new InstalledMod(m.UniqueID, m.Name, m.Version.ToString(), m.Author))
                .OrderBy(m => m.Name, StringComparer.OrdinalIgnoreCase)
                .ThenBy(m => m.Id, StringComparer.Ordinal)
                .ToList();
        }

        private static FarmerData ToFarmerData(Farmer farmer)
        {
            // Sorted so that equal state always serializes (and fingerprints) the same.
            var fish = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int[]> pair in farmer.fishCaught.Pairs)
            {
                fish[ItemIds.Unqualify(pair.Key)] = pair.Value.Length > 0 ? pair.Value[0] : 0;
            }

            var friendships = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, Friendship> pair in farmer.friendshipData.Pairs)
            {
                friendships[pair.Key] = pair.Value.Points;
            }

            List<string> knownRecipes = farmer.cookingRecipes.Keys.OrderBy(name => name, StringComparer.Ordinal).ToList();

            var cooked = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int> pair in farmer.recipesCooked.Pairs)
            {
                cooked[ItemIds.Unqualify(pair.Key)] = pair.Value;
            }

            return new FarmerData(
                UniqueId: farmer.UniqueMultiplayerID,
                Name: farmer.Name,
                Host: farmer.IsMainPlayer,
                Money: farmer.Money,
                TotalMoneyEarned: farmer.totalMoneyEarned,
                FishCaught: fish,
                FriendshipPoints: friendships,
                CookingRecipesKnown: knownRecipes,
                RecipesCooked: cooked,
                Skills: ReadSkills(farmer));
        }

        /// <summary>Base levels (the net fields, not the buffed FarmingLevel etc. properties).</summary>
        private static Skills ReadSkills(Farmer farmer)
        {
            Skill Read(int level, int skill) =>
                new(level, skill < farmer.experiencePoints.Length ? farmer.experiencePoints[skill] : 0);

            return new Skills(
                Farming: Read(farmer.farmingLevel.Value, Farmer.farmingSkill),
                Fishing: Read(farmer.fishingLevel.Value, Farmer.fishingSkill),
                Foraging: Read(farmer.foragingLevel.Value, Farmer.foragingSkill),
                Mining: Read(farmer.miningLevel.Value, Farmer.miningSkill),
                Combat: Read(farmer.combatLevel.Value, Farmer.combatSkill),
                Luck: Read(farmer.luckLevel.Value, Farmer.luckSkill));
        }

        private static IReadOnlyList<string> ReadMuseumDonations()
        {
            if (Game1.getLocationFromName(MuseumLocation) is not LibraryMuseum museum)
                return Array.Empty<string>();

            return museum.museumPieces.Values
                .Select(ItemIds.Unqualify)
                .Distinct(StringComparer.Ordinal)
                .OrderBy(id => id, StringComparer.Ordinal)
                .ToList();
        }
    }
}
