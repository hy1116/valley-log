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
                        Truncate(m.Author, MaxModTextLength)))
                    .ToList(),
                InstallId = Truncate(snapshot.InstallId, MaxShortTextLength),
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
            };
        }

        /// <summary>Keeps entries with acceptable keys, sorted so that fingerprints stay stable.</summary>
        private static IReadOnlyDictionary<string, int> Limit(IReadOnlyDictionary<string, int> source)
        {
            var result = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int> pair in source.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (result.Count >= MaxEntries) break;
                if (IsValidKey(pair.Key, MaxKeyLength)) result[pair.Key] = pair.Value;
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
