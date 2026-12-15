using System;
using System.Collections.Generic;
using System.Linq;

namespace ValleyLog.Sync
{
    /// <summary>
    /// Fits a snapshot into the server's validation limits (com.valleylog.farm.FarmSnapshot), so that one
    /// unusual value, such as a modded item with a long id or a mod with a long version, does not get the
    /// whole snapshot rejected. Entries whose keys are too long are dropped: the server's catalog only
    /// knows vanilla ids, which are short. Free text is shortened instead.
    /// </summary>
    public static class SnapshotLimits
    {
        public const int MaxFarmers = 16;
        public const int MaxEntries = 1000;
        public const int MaxShippedEntries = 3000;
        public const int MaxMuseumDonations = 500;
        public const int MaxKeyLength = 64;
        public const int MaxRecipeNameLength = 100;
        public const int MaxNameLength = 100;
        public const int MaxShortTextLength = 32;
        public const int MaxModTextLength = 200;
        public const int MaxModVersionLength = 50;

        public static FarmSnapshot Apply(FarmSnapshot snapshot)
        {
            return snapshot with
            {
                GameVersion = Truncate(snapshot.GameVersion, MaxShortTextLength),
                FarmName = Truncate(snapshot.FarmName, MaxNameLength),
                Farmers = snapshot.Farmers.Take(MaxFarmers).Select(Apply).ToList(),
                MuseumDonations = snapshot.MuseumDonations
                    .Where(id => IsValidKey(id, MaxKeyLength))
                    .Take(MaxMuseumDonations)
                    .ToList(),
                SmapiVersion = Truncate(snapshot.SmapiVersion, MaxShortTextLength),
                Mods = snapshot.Mods?
                    .Where(m => IsValidKey(m.Id, MaxModTextLength))
                    .Take(MaxEntries)
                    .Select(m => new InstalledMod(
                        m.Id,
                        Truncate(m.Name, MaxModTextLength) ?? m.Id,
                        Truncate(m.Version, MaxModVersionLength) ?? "",
                        Truncate(m.Author, MaxModTextLength),
                        m.NexusId))
                    .ToList(),
                InstallId = Truncate(snapshot.InstallId, MaxShortTextLength),
                Weather = Truncate(snapshot.Weather, 16),
                ItemsOwned = snapshot.ItemsOwned == null ? null : LimitOwned(snapshot.ItemsOwned),
                CommunityCenter = snapshot.CommunityCenter == null ? null : Apply(snapshot.CommunityCenter),
                GoldenWalnuts = snapshot.GoldenWalnuts == null ? null : snapshot.GoldenWalnuts with
                {
                    Found = Math.Clamp(snapshot.GoldenWalnuts.Found, 0, MaxWalnuts),
                    Held = Math.Clamp(snapshot.GoldenWalnuts.Held, 0, MaxWalnuts),
                    LimitedDrops = Limit(snapshot.GoldenWalnuts.LimitedDrops, MaxWalnutSources),
                },
                Crops = snapshot.Crops?
                    .Where(c => IsValidKey(c.Location, MaxShortTextLength) && IsValidKey(c.SeedId, MaxKeyLength)
                        && (c.HarvestId == null || IsValidKey(c.HarvestId, MaxKeyLength)) && c.Tiles > 0)
                    .Take(MaxCropGroups)
                    .Select(c => c with
                    {
                        Name = Truncate(c.Name, MaxNameLength),
                        Fertilizer = Truncate(c.Fertilizer, MaxKeyLength),
                    })
                    .ToList(),
                Buildings = snapshot.Buildings == null ? null : snapshot.Buildings with
                {
                    Farm = snapshot.Buildings.Farm
                        .Where(b => IsValidKey(b.Type, MaxKeyLength))
                        .Take(MaxBuildings)
                        .ToList(),
                },
            };
        }

        public const int MaxBuildings = 300;

        /// <summary>Groups of tiles with the same crop and state; a farm rarely has more than a few dozen.</summary>
        public const int MaxCropGroups = 500;
        public const int MaxProfessions = 100;

        /// <summary>Mods can add walnuts, but not this many.</summary>
        public const int MaxWalnuts = 1000;
        public const int MaxWalnutSources = 100;

        public const int MaxBundles = 200;
        public const int MaxBundleKeyLength = 100;
        public const int MaxBundleDefinitionLength = 2000;
        public const int MaxBundleSlots = 100;

        /// <summary>Bundles with an oversized definition are dropped; modded item ids may be long, so they get more room.</summary>
        private static CommunityCenterData Apply(CommunityCenterData cc)
        {
            return cc with
            {
                BundleData = cc.BundleData
                    .Where(b => IsValidKey(b.Key, MaxBundleKeyLength) && b.Value.Length <= MaxBundleDefinitionLength)
                    .Take(MaxBundles)
                    .ToDictionary(b => b.Key, b => b.Value),
                BundleProgress = cc.BundleProgress
                    .Where(b => IsValidKey(b.Key, MaxShortTextLength) && b.Value.Count <= MaxBundleSlots)
                    .Take(MaxBundles)
                    .ToDictionary(b => b.Key, b => b.Value),
                ItemNames = cc.ItemNames
                    .Where(i => IsValidKey(i.Key, MaxBundleKeyLength))
                    .Take(MaxEntries)
                    .ToDictionary(i => i.Key, i => Truncate(i.Value, MaxNameLength) ?? i.Key),
            };
        }

        private static FarmerData Apply(FarmerData farmer)
        {
            return farmer with
            {
                Name = Truncate(farmer.Name, MaxNameLength) ?? "",
                FishCaught = Limit(farmer.FishCaught),
                FriendshipPoints = Limit(farmer.FriendshipPoints),
                CookingRecipesKnown = farmer.CookingRecipesKnown?
                    .Where(name => IsValidKey(name, MaxRecipeNameLength))
                    .Take(MaxEntries)
                    .ToList(),
                RecipesCooked = farmer.RecipesCooked == null ? null : Limit(farmer.RecipesCooked),
                ItemsShipped = farmer.ItemsShipped == null ? null : Limit(farmer.ItemsShipped, MaxShippedEntries),
                CraftingRecipes = farmer.CraftingRecipes == null ? null : Limit(farmer.CraftingRecipes, MaxEntries, MaxRecipeNameLength),
                MonstersKilled = farmer.MonstersKilled == null ? null : Limit(farmer.MonstersKilled),
                Professions = farmer.Professions?.Take(MaxProfessions).ToList(),
            };
        }

        private static IReadOnlyDictionary<string, IReadOnlyList<int>> LimitOwned(IReadOnlyDictionary<string, IReadOnlyList<int>> source)
        {
            var result = new SortedDictionary<string, IReadOnlyList<int>>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, IReadOnlyList<int>> pair in source.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (result.Count >= MaxShippedEntries) break;
                if (IsValidKey(pair.Key, MaxKeyLength) && pair.Value.Count == 4) result[pair.Key] = pair.Value;
            }
            return result;
        }

        /// <summary>Keeps entries with acceptable keys, sorted so that fingerprints stay stable.</summary>
        private static IReadOnlyDictionary<string, int> Limit(IReadOnlyDictionary<string, int> source, int maxEntries = MaxEntries, int maxKeyLength = MaxKeyLength)
        {
            var result = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int> pair in source.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (result.Count >= maxEntries) break;
                if (IsValidKey(pair.Key, maxKeyLength)) result[pair.Key] = pair.Value;
            }
            return result;
        }

        private static bool IsValidKey(string? key, int maxLength)
        {
            return !string.IsNullOrWhiteSpace(key) && key.Length <= maxLength;
        }

        private static string? Truncate(string? text, int maxLength)
        {
            return text == null || text.Length <= maxLength ? text : text.Substring(0, maxLength);
        }
    }
}
