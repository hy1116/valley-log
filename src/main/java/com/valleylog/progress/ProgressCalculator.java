package com.valleylog.progress;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.valleylog.catalog.Catalog;
import com.valleylog.catalog.CatalogEntry;
import com.valleylog.catalog.CookingRecipe;
import com.valleylog.catalog.CraftingRecipe;
import com.valleylog.catalog.Fish;
import com.valleylog.catalog.GameCatalog;
import com.valleylog.catalog.Villager;
import com.valleylog.progress.SaveProgress.CookingProgress;
import com.valleylog.progress.SaveProgress.CraftingProgress;
import com.valleylog.progress.SaveProgress.FarmerProgress;
import com.valleylog.progress.SaveProgress.Friendship;
import com.valleylog.progress.SaveProgress.MonsterGoalProgress;
import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.FarmerData;
import com.valleylog.farm.FarmSnapshot.ModVillager;

/** 읽어 들인 세이브 데이터를 게임 카탈로그와 비교한다. 카탈로그에 없는 id는 무시한다. */
@Component
public class ProgressCalculator {

    static final int POINTS_PER_HEART = 250;

    private final GameCatalog catalog;

    public ProgressCalculator(GameCatalog catalog) {
        this.catalog = catalog;
    }

    public SaveProgress calculate(FarmSnapshot save) {
        CommunityCenterProgress center = save.communityCenter() == null ? null : CommunityCenterProgress.of(save.communityCenter());
        CollectionProgress museum = collection(catalog.museum(), save.museumDonations());
        Map<String, String> modFish = modFish(save.modFish());
        Map<String, ModVillager> modVillagers = modVillagers(save.modVillagers());
        return new SaveProgress(
                save.gameVersion(),
                save.farmName(),
                save.date(),
                museum,
                save.farmers().stream().map(data -> {
                    FarmerProgress progress = farmer(data, modFish, modVillagers);
                    return progress.withAchievements(AchievementCalculator.of(catalog, save, data, progress, museum));
                }).toList(),
                center,
                save.weather(),
                save.timeOfDay(),
                save.itemsOwned(),
                save.goldenWalnuts(),
                save.crops(),
                save.buildings(),
                UnlockedAreas.of(save, center),
                save.fruitTrees(),
                save.giantCrops(),
                save.itemNames(),
                save.storages(),
                save.lostBooksFound(),
                modFish,
                save.modCrops() == null ? null : save.modCrops().stream()
                        .filter(c -> !catalog.crops().contains(c.id()) && !catalog.prices().containsKey(c.id())).toList(),
                save.booksellerDays(),
                save.rarecrows());
    }

    /**
     * 모드가 보낸 도감 물고기 중 기본 게임에 없는 것. 망둥이나 해파리처럼 id가 숫자가 아닌 기본 게임 아이템은
     * 모든 기본 게임 아이템이 든 가격 목록으로 걸러 낸다.
     */
    private Map<String, String> modFish(Map<String, String> names) {
        if (names == null) return null;
        Map<String, String> result = new java.util.TreeMap<>();
        names.forEach((id, name) -> {
            if (!catalog.prices().containsKey(id) && !catalog.fish().contains(id)) result.put(id, name);
        });
        return result;
    }

    /** 모드가 보낸 주민 중 카탈로그에 없는 것, 이름순. */
    private Map<String, ModVillager> modVillagers(Map<String, ModVillager> villagers) {
        if (villagers == null) return null;
        Map<String, ModVillager> result = new LinkedHashMap<>();
        villagers.entrySet().stream()
                .filter(e -> !catalog.villagers().contains(e.getKey()))
                .sorted(Comparator.comparing((Map.Entry<String, ModVillager> e) -> e.getValue().name()).thenComparing(Map.Entry::getKey))
                .forEach(e -> result.put(e.getKey(), e.getValue()));
        return result;
    }

    private FarmerProgress farmer(FarmerData data, Map<String, String> modFish, Map<String, ModVillager> modVillagers) {
        return new FarmerProgress(
                data.uniqueId(),
                data.name(),
                data.host(),
                data.money(),
                data.totalMoneyEarned(),
                fish(data.fishCaught()),
                friendships(data.friendshipPoints()),
                cooking(data.cookingRecipesKnown(), data.recipesCooked()),
                data.skills(),
                data.itemsShipped() == null ? null : collection(catalog.shipping(), positive(data.itemsShipped())),
                data.craftingRecipes() == null ? null : crafting(data.craftingRecipes()),
                data.monstersKilled() == null ? null : monsterGoals(data.monstersKilled()),
                data.professions(),
                data.powers() == null ? null : collection(catalog.powers(), Set.copyOf(data.powers())),
                data.quests(),
                data.secretNotes(),
                null,
                modFish == null ? null : modFish.keySet().stream().filter(id -> data.fishCaught().getOrDefault(id, 0) > 0).toList(),
                modVillagers == null ? null : modVillagers.entrySet().stream()
                        .map(e -> friendship(e.getKey(), e.getValue().name(), e.getValue().datable(),
                                data.friendshipPoints().getOrDefault(e.getKey(), 0)))
                        .toList(),
                data.tools(),
                data.masteryExperience());
    }

    private CraftingProgress crafting(Map<String, Integer> recipes) {
        return new CraftingProgress(
                collection(catalog.crafting(), positive(recipes)),
                catalog.crafting().all().stream().map(CraftingRecipe::id).filter(recipes::containsKey).toList());
    }

    private List<MonsterGoalProgress> monsterGoals(Map<String, Integer> killed) {
        return catalog.monsterGoals().all().stream().map(goal -> {
            int kills = goal.targets().stream().mapToInt(t -> killed.getOrDefault(t, 0)).sum();
            return new MonsterGoalProgress(goal.id(), kills, goal.count(), kills >= goal.count());
        }).toList();
    }

    /** 횟수가 0보다 큰 키. 배웠지만 제작한 적 없는 레시피는 맵에 0으로 들어 있다. */
    private static Set<String> positive(Map<String, Integer> counts) {
        return counts.entrySet().stream().filter(e -> e.getValue() != null && e.getValue() > 0).map(Map.Entry::getKey)
                .collect(java.util.stream.Collectors.toSet());
    }

    private CookingProgress cooking(List<String> knownRecipeNames, Map<String, Integer> cooked) {
        Set<String> known = knownRecipeNames == null ? Set.of() : Set.copyOf(knownRecipeNames);
        Map<String, Integer> cookedCounts = cooked == null ? Map.of() : cooked;
        List<CookingRecipe> recipes = catalog.cooking().all();
        List<String> cookedIds = recipes.stream()
                .map(CookingRecipe::id)
                .filter(id -> cookedCounts.getOrDefault(id, 0) > 0)
                .toList();
        List<String> knownIds = recipes.stream()
                .filter(r -> known.contains(r.recipeName()))
                .map(CookingRecipe::id)
                .toList();
        return new CookingProgress(CollectionProgress.of(cookedIds, recipes.size()), knownIds);
    }

    private CollectionProgress fish(Map<String, Integer> caught) {
        List<Fish> collectible = catalog.fish().all().stream().filter(Fish::countsTowardCollection).toList();
        List<String> done = collectible.stream()
                .map(Fish::id)
                .filter(id -> caught.getOrDefault(id, 0) > 0)
                .toList();
        return CollectionProgress.of(done, collectible.size());
    }

    private List<Friendship> friendships(Map<String, Integer> points) {
        return catalog.villagers().all().stream().map(v -> friendship(v, points.getOrDefault(v.id(), 0))).toList();
    }

    private static Friendship friendship(Villager villager, int points) {
        return friendship(villager.id(), villager.name(), villager.marriageable(), points);
    }

    private static Friendship friendship(String id, String name, boolean marriageable, int points) {
        int hearts = Math.min(points / POINTS_PER_HEART, 14);
        return new Friendship(id, name, points, hearts, marriageable ? 8 : 10);
    }

    private static <T extends CatalogEntry> CollectionProgress collection(Catalog<T> catalog, Set<String> doneIds) {
        List<String> done = catalog.all().stream().map(CatalogEntry::id).filter(doneIds::contains).toList();
        return CollectionProgress.of(done, catalog.size());
    }
}
