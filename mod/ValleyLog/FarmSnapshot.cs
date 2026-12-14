using System.Collections.Generic;

namespace ValleyLog
{
    // Wire format of PUT /api/ingest/snapshot; mirrors com.valleylog.farm.FarmSnapshot on the server.
    // Property names are converted to camelCase when serialized (dictionary keys are not).

    internal sealed class FarmSnapshot
    {
        /// <summary>ISO-8601 UTC instant, e.g. 2026-12-14T10:00:00.000Z. Null while computing the change fingerprint.</summary>
        public string? CapturedAt { get; set; }
        public string? GameVersion { get; set; }
        public string? FarmName { get; set; }
        public GameDate Date { get; set; } = new();
        public List<FarmerData> Farmers { get; set; } = new();
        public List<string> MuseumDonations { get; set; } = new();
    }

    internal sealed class GameDate
    {
        public int Year { get; set; }
        public string Season { get; set; } = "spring";
        public int Day { get; set; }
    }

    internal sealed class FarmerData
    {
        public long UniqueId { get; set; }
        public string Name { get; set; } = "";
        public bool Host { get; set; }
        public long Money { get; set; }
        public long TotalMoneyEarned { get; set; }

        /// <summary>Unqualified item id (e.g. "128") → number caught.</summary>
        public Dictionary<string, int> FishCaught { get; set; } = new();

        /// <summary>NPC internal name → friendship points (250 per heart).</summary>
        public Dictionary<string, int> FriendshipPoints { get; set; } = new();
    }
}
