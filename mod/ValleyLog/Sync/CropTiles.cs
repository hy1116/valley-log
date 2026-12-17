using System;
using System.Collections.Generic;
using System.Linq;

namespace ValleyLog.Sync
{
    /// <summary>작물 한 칸 한 칸을 서버가 받는 묶음으로 만든다. 게임과 무관해서 테스트할 수 있다.</summary>
    public static class CropTiles
    {
        /// <summary>
        /// 매일 물을 줄 때 수확까지 남은 일수를 게임의 Crop 필드로 계산한다. <paramref name="dayOfCurrentPhase"/>가
        /// 그 단계의 일수에 닿으면 다음 단계로 넘어가고, 마지막 단계(99999일)가 다 자란 상태다.
        /// 다 자란 뒤 다시 열리는 작물은 반대로 <paramref name="dayOfCurrentPhase"/>를 0까지 줄인다.
        /// </summary>
        /// <returns>수확할 수 있으면 0, 시들었으면 null.</returns>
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
        /// 값이 같은 칸(1이어야 하는 <see cref="PlantedCrop.Tiles"/>만 빼고 모두 비교)을 세어, 장소와 빠른 수확
        /// 순서로 늘 같게 정렬한다.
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

        /// <summary>
        /// 게임(FruitTree.GetQuality)처럼, 다 자란 뒤 112일마다 열매 품질이 한 단계 오른다. 벼락을 맞아 석탄이 열리는 동안은 일반이다.
        /// </summary>
        /// <param name="daysUntilMature">게임의 값. 다 자란 뒤에는 음수로 계속 줄어든다.</param>
        /// <returns>0 일반, 1 은, 2 금, 3 이리듐.</returns>
        public static int FruitQuality(int daysUntilMature, bool struckByLightning)
        {
            if (struckByLightning) return 0;
            if (daysUntilMature <= -336) return 3;
            if (daysUntilMature <= -224) return 2;
            return daysUntilMature <= -112 ? 1 : 0;
        }

        /// <summary>값이 같은 나무(<see cref="PlantedFruitTree.Trees"/>만 빼고)를 세어 장소와 종류 순서로 정렬한다.</summary>
        public static IReadOnlyList<PlantedFruitTree> GroupTrees(IEnumerable<PlantedFruitTree> trees)
        {
            return trees
                .GroupBy(t => t with { Trees = 0 })
                .Select(g => g.Key with { Trees = g.Sum(t => t.Trees) })
                .OrderBy(t => t.Location, StringComparer.Ordinal)
                .ThenBy(t => t.TreeId, StringComparer.Ordinal)
                .ThenBy(t => t.DaysToMature)
                .ThenByDescending(t => t.Quality)
                .ThenByDescending(t => t.Fruits)
                .ToList();
        }

        /// <summary>장소와 종류가 같은 거대 작물을 센다.</summary>
        public static IReadOnlyList<GiantCropGroup> GroupGiantCrops(IEnumerable<GiantCropGroup> crops)
        {
            return crops
                .GroupBy(c => c with { Count = 0 })
                .Select(g => g.Key with { Count = g.Sum(c => c.Count) })
                .OrderBy(c => c.Location, StringComparer.Ordinal)
                .ThenBy(c => c.CropId, StringComparer.Ordinal)
                .ToList();
        }
    }
}
