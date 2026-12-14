using StardewModdingAPI;
using StardewModdingAPI.Utilities;

namespace ValleyLog
{
    /// <summary>Contents of config.json, created by SMAPI on first launch.</summary>
    internal sealed class ModConfig
    {
        /// <summary>Base URL of the Valley Log server.</summary>
        public string ServerUrl { get; set; } = "http://localhost:18080";

        /// <summary>Ingest token (vl_...). Filled in by the valleylog_register command.</summary>
        public string IngestToken { get; set; } = "";

        /// <summary>Farm id, for information only (shown by valleylog_status).</summary>
        public string FarmId { get; set; } = "";

        /// <summary>Sync when a save is loaded and after each end-of-day save.</summary>
        public bool SyncOnSave { get; set; } = true;

        /// <summary>Also sync during the day every N real-time minutes, only if something changed. 0 disables.</summary>
        public int SyncIntervalMinutes { get; set; } = 2;

        /// <summary>Key to sync immediately.</summary>
        public KeybindList SyncKey { get; set; } = KeybindList.Parse("F9");
    }
}
