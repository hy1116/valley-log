using System;
using System.Collections.Generic;
using System.Globalization;

namespace ValleyLog.Sync
{
    /// <summary>Reads the update keys in a mod's manifest, which say where SMAPI looks for new versions.</summary>
    public static class UpdateKeys
    {
        /// <summary>
        /// The Nexus Mods page number in keys like "Nexus:1915" or "Nexus:1915@subkey", or null if there is none.
        /// Authors without a page yet often leave a placeholder such as "Nexus:-1" or "Nexus:???".
        /// </summary>
        public static int? NexusId(IEnumerable<string>? updateKeys)
        {
            foreach (string? key in updateKeys ?? Array.Empty<string>())
            {
                string[] parts = (key ?? "").Split(':', 2);
                if (parts.Length == 2
                    && parts[0].Trim().Equals("Nexus", StringComparison.OrdinalIgnoreCase)
                    && int.TryParse(parts[1].Split('@')[0].Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out int id)
                    && id > 0)
                {
                    return id;
                }
            }
            return null;
        }
    }
}
