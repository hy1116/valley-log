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
                InstallId: string.IsNullOrWhiteSpace(installId) ? null : installId,
                CommunityCenter: ReadCommunityCenter(),
                Weather: ReadWeather(),
                // Whole hours: fish times are on the hour, and syncing every 10 game minutes would be wasteful.
                TimeOfDay: Game1.timeOfDay / 100 * 100));
        }

        private static CommunityCenterData ReadCommunityCenter()
        {
            var bundleData = new SortedDictionary<string, string>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, string> pair in Game1.netWorldState.Value.BundleData)
            {
                bundleData[pair.Key] = pair.Value;
            }

            var progress = new SortedDictionary<string, IReadOnlyList<bool>>(StringComparer.Ordinal);
            foreach (KeyValuePair<int, bool[]> pair in Game1.netWorldState.Value.Bundles.Pairs)
            {
                progress[pair.Key.ToString()] = pair.Value.ToArray();
            }

            // Names as the player sees them, so modded items (e.g. from Stardew Valley Expanded) have a readable name.
            var itemNames = new SortedDictionary<string, string>(StringComparer.Ordinal);
            foreach (string definition in bundleData.Values)
            {
                foreach (string id in BundleItemIds(definition))
                {
                    if (!itemNames.ContainsKey(id))
                        itemNames[id] = ItemRegistry.GetDataOrErrorItem(id).DisplayName;
                }
            }

            return new CommunityCenterData(bundleData, progress, itemNames, Game1.MasterPlayer.mailReceived.Contains("JojaMember"));
        }

        /// <summary>Item ids of a bundle definition ("name/reward/id count quality .../..."); -1 means gold.</summary>
        private static IEnumerable<string> BundleItemIds(string definition)
        {
            string[] fields = definition.Split('/');
            if (fields.Length < 3)
                yield break;
            string[] items = fields[2].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i + 2 < items.Length; i += 3)
            {
                if (items[i] != "-1")
                    yield return ItemIds.Unqualify(items[i]);
            }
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
                Skills: ReadSkills(farmer),
                ItemsShipped: Sorted(farmer.basicShipped.Pairs, unqualify: true),
                CraftingRecipes: Sorted(farmer.craftingRecipes.Pairs, unqualify: false),
                MonstersKilled: Sorted(farmer.stats.specificMonstersKilled, unqualify: false));
        }

        private static SortedDictionary<string, int> Sorted(IEnumerable<KeyValuePair<string, int>> pairs, bool unqualify)
        {
            var result = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int> pair in pairs)
            {
                result[unqualify ? ItemIds.Unqualify(pair.Key) : pair.Key] = pair.Value;
            }
            return result;
        }

        /// <summary>Weather in the valley (the island has its own), as the server names it.</summary>
        private static string ReadWeather()
        {
            var weather = Game1.netWorldState.Value.GetWeatherForLocation("Default");
            if (weather.IsLightning) return "stormy";
            if (weather.IsRaining) return weather.IsGreenRain ? "greenRain" : "rainy";
            if (weather.IsSnowing) return "snowy";
            if (weather.IsDebrisWeather) return "windy";
            return "sunny";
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
