package com.valleylog.progress;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import com.valleylog.catalog.Achievement;
import com.valleylog.catalog.Fish;
import com.valleylog.catalog.GameCatalog;
import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.FarmerData;
import com.valleylog.progress.SaveProgress.AchievementProgress;
import com.valleylog.progress.SaveProgress.FarmerProgress;

/**
 * 업적의 달성 여부는 게임의 기록을 그대로 따르고, 셀 수 있는 조건은 지금 얼마나 했는지 계산한다. 게임은 조건을 채워도
 * 하루가 끝날 때처럼 정해진 때에 업적을 주므로, 수를 다 채웠어도 아직 달성하지 않았을 수 있다.
 */
final class AchievementCalculator {

    private static final int POLYCULTURE_SHIPPED = 15;

    private AchievementCalculator() {
    }

    /** @return 카탈로그 순서. 달성한 업적을 모르면(1.6.0까지의 모드) achieved가 null이고 센 수만 있다 */
    static List<AchievementProgress> of(GameCatalog catalog, FarmSnapshot save, FarmerData data, FarmerProgress progress, CollectionProgress museum) {
        Set<String> achieved = data.achievements() == null ? null
                : data.achievements().stream().map(String::valueOf).collect(Collectors.toSet());
        return catalog.achievements().all().stream().map(a -> {
            Count count = a.metric() == null ? null : count(a, catalog, save, data, progress, museum);
            return new AchievementProgress(a.id(), achieved == null ? null : achieved.contains(a.id()),
                    count == null ? null : count.done(),
                    count == null ? null : a.count() == null ? (Long) count.all() : Long.valueOf(a.count()));
        }).toList();
    }

    /** @param all 셀 수 있는 것 전체. 전체를 채우는 업적에만 쓴다 */
    private record Count(long done, long all) {

        static Count of(long done) {
            return new Count(done, 0);
        }

        static Count of(CollectionProgress collection) {
            return collection == null ? null : new Count(collection.completed(), collection.total());
        }
    }

    /** 모르면 null. */
    private static Count count(Achievement achievement, GameCatalog catalog, FarmSnapshot save, FarmerData data, FarmerProgress progress,
                               CollectionProgress museum) {
        Map<String, Integer> shipped = data.itemsShipped();
        return switch (achievement.metric()) {
            case EARNED -> Count.of(data.totalMoneyEarned());
            case MUSEUM -> Count.of(museum);
            case FRIENDS_5_HEARTS -> Count.of(friends(data, 5));
            case FRIENDS_10_HEARTS -> Count.of(friends(data, 10));
            case COOKED -> data.recipesCooked() == null ? null : Count.of(progress.cooking().cooked());
            case CRAFTED -> progress.crafting() == null ? null : Count.of(progress.crafting().crafted());
            case FISH_KINDS -> Count.of(progress.fish());
            case FISH_CAUGHT -> Count.of(catalog.fish().all().stream().filter(Fish::countsTowardCollection)
                    .mapToLong(f -> value(data.fishCaught(), f.id())).sum());
            case QUESTS -> data.questsCompleted() == null ? null : Count.of(data.questsCompleted());
            case SHIPPED -> Count.of(progress.shipping());
            // 농가는 호스트의 것만 안다. 일꾼은 자기 오두막을 업그레이드한다.
            case HOUSE -> save.buildings() == null || !data.host() ? null : Count.of(save.buildings().houseUpgradeLevel());
            case POLYCULTURE -> shipped == null ? null : new Count(
                    achievement.targets().stream().filter(id -> value(shipped, id) >= POLYCULTURE_SHIPPED).count(), achievement.targets().size());
            case MONOCULTURE -> shipped == null ? null : Count.of(
                    achievement.targets().stream().mapToInt(id -> value(shipped, id)).max().orElse(0));
        };
    }

    /** 게임처럼 모드 주민까지 모두 센다. */
    private static long friends(FarmerData data, int hearts) {
        return data.friendshipPoints().values().stream()
                .filter(points -> points != null && points >= hearts * ProgressCalculator.POINTS_PER_HEART).count();
    }

    private static int value(Map<String, Integer> counts, String id) {
        Integer count = counts.get(id);
        return count == null ? 0 : count;
    }
}
