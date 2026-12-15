using System;
using System.Collections.Generic;
using System.Linq;

namespace ValleyLog.Sync
{
    /// <summary>Turns single crop tiles into the groups the server receives. Game-independent, so it can be tested.</summary>
    public static class CropTiles
    {
        /// <summary>
        /// Days until a crop can be harvested if it is watered every day, from the game's Crop fields: it moves to the
        /// next phase once <paramref name="dayOfCurrentPhase"/> reaches the phase's days, and the last phase (99999 days)
        /// is the grown one. A grown crop that regrows counts <paramref name="dayOfCurrentPhase"/> down to 0 instead.
        /// </summary>
        /// <returns>0 when ready; null when dead.</returns>
        public static int? DaysToHarvest(IReadOnlyList<int> phaseDays, int currentPhase, int dayOfCurrentPhase, bool fullyGrown, bool dead)
        {
            if (dead) return null;
            int last = phaseDays.Count - 1;
            if (currentPhase >= last)
                return fullyGrown ? Math.Max(0, dayOfCurrentPhase) : 0;
            int days = Math.Max(0, phaseDays[currentPhase] - dayOfCurrentPhase);
            for (int i = currentPhase + 1; i < last; i++)
                days += phaseDays[i];
            return days;
        }

        /// <summary>
        /// Counts tiles with equal values (everything but <see cref="PlantedCrop.Tiles"/>, which should be 1), in a
        /// stable order: by location, then soonest harvest.
        /// </summary>
        public static IReadOnlyList<PlantedCrop> Group(IEnumerable<PlantedCrop> tiles)
        {
            return tiles
                .GroupBy(t => t with { Tiles = 0 })
                .Select(g => g.Key with { Tiles = g.Sum(t => t.Tiles) })
                .OrderBy(c => c.Location, StringComparer.Ordinal)
                .ThenBy(c => c.DaysToHarvest ?? int.MaxValue)
                .ThenBy(c => c.SeedId, StringComparer.Ordinal)
                .ThenBy(c => c.Fertilizer, StringComparer.Ordinal)
                .ThenBy(c => c.Watered)
                .ToList();
        }
    }
}
