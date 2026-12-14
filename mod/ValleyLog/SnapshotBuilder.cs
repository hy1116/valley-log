using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using StardewValley;
using StardewValley.Locations;

namespace ValleyLog
{
    /// <summary>Reads the current game state into a <see cref="FarmSnapshot"/>. Must run on the game thread.</summary>
    internal static class SnapshotBuilder
    {
        // Server-side validation limits (see FarmSnapshot.java).
        private const int MaxFarmers = 16;
        private const int MaxMapEntries = 1000;
        private const int MaxMuseum = 500;
        private const int MaxKeyLength = 64;
        private const int MaxNameLength = 100;

        private const string QualifiedObjectPrefix = "(O)";

        public static FarmSnapshot Build()
        {
            long hostId = Game1.MasterPlayer.UniqueMultiplayerID;

            List<FarmerData> farmers = Game1.getAllFarmers()
                .Where(f => !string.IsNullOrWhiteSpace(f.Name)) // unclaimed cabins have a nameless farmhand
                .GroupBy(f => f.UniqueMultiplayerID)
                .Select(g => g.First())
                .OrderByDescending(f => f.UniqueMultiplayerID == hostId)
                .Take(MaxFarmers)
                .Select(f => ToFarmer(f, f.UniqueMultiplayerID == hostId))
                .ToList();

            return new FarmSnapshot
            {
                GameVersion = Truncate(Game1.version, 32),
                FarmName = Truncate(Game1.MasterPlayer.farmName.Value, MaxNameLength),
                Date = new GameDate
                {
                    Year = Math.Max(1, Game1.year),
                    Season = Game1.currentSeason ?? "spring",
                    Day = Math.Clamp(Game1.dayOfMonth, 1, 28),
                },
                Farmers = farmers,
                MuseumDonations = ReadMuseum(),
            };
        }

        public static string Now()
        {
            return DateTime.UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", CultureInfo.InvariantCulture);
        }

        private static FarmerData ToFarmer(Farmer farmer, bool host)
        {
            var fish = new Dictionary<string, int>();
            foreach (KeyValuePair<string, int[]> pair in farmer.fishCaught.Pairs)
            {
                string id = Unqualify(pair.Key);
                if (fish.Count >= MaxMapEntries || id.Length > MaxKeyLength)
                    continue;
                fish[id] = pair.Value.Length > 0 ? pair.Value[0] : 0;
            }

            var friendships = new Dictionary<string, int>();
            foreach (KeyValuePair<string, Friendship> pair in farmer.friendshipData.Pairs)
            {
                if (friendships.Count >= MaxMapEntries || pair.Key.Length > MaxKeyLength)
                    continue;
                friendships[pair.Key] = pair.Value?.Points ?? 0;
            }

            return new FarmerData
            {
                UniqueId = farmer.UniqueMultiplayerID,
                Name = Truncate(farmer.Name, MaxNameLength) ?? "",
                Host = host,
                Money = farmer.Money,
                TotalMoneyEarned = farmer.totalMoneyEarned,
                FishCaught = fish,
                FriendshipPoints = friendships,
            };
        }

        private static List<string> ReadMuseum()
        {
            if (Game1.getLocationFromName("ArchaeologyHouse") is not LibraryMuseum museum)
                return new List<string>();

            return museum.museumPieces.Pairs
                .Select(p => Unqualify(p.Value))
                .Where(id => !string.IsNullOrWhiteSpace(id) && id.Length <= MaxKeyLength)
                .Distinct()
                .Take(MaxMuseum)
                .ToList();
        }

        private static string Unqualify(string itemId)
        {
            return itemId.StartsWith(QualifiedObjectPrefix, StringComparison.Ordinal)
                ? itemId.Substring(QualifiedObjectPrefix.Length)
                : itemId;
        }

        private static string? Truncate(string? value, int max)
        {
            return value == null || value.Length <= max ? value : value.Substring(0, max);
        }
    }
}
