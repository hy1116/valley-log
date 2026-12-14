namespace ValleyLog
{
    /// <summary>Mod settings, stored in config.json. The website fills these in for downloaded packages.</summary>
    public sealed class ModConfig
    {
        /// <summary>Set to false to stop sending data.</summary>
        public bool Enabled { get; set; } = true;

        /// <summary>Base URL of the Valley Log server, e.g. https://valleylog.hypepia.com.</summary>
        public string ServerUrl { get; set; } = "";

        /// <summary>Ingest token (vl_...) of your farm. Keep it secret: it allows writing to your farm.</summary>
        public string IngestToken { get; set; } = "";

        /// <summary>Whether to include your installed mod list (shown on the farm's dashboard).</summary>
        public bool ShareModList { get; set; } = true;

        /// <summary>How often (seconds) to check for changes while playing. Unchanged state is never re-sent.</summary>
        public int SyncIntervalSeconds { get; set; } = 5;
    }
}
