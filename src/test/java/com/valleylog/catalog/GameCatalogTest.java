package com.valleylog.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

class GameCatalogTest {

    private final GameCatalog catalog = new GameCatalog(JsonMapper.builder().build());

    @Test
    void loadsAllSocialVillagers() {
        assertThat(catalog.villagers().size()).isEqualTo(34);
        assertThat(catalog.villagers().all()).filteredOn(Villager::marriageable).hasSize(12);
        assertThat(catalog.villagers().find("Krobus")).get()
                .returns(false, Villager::marriageable)
                .returns(10, Villager::maxHearts);
    }

    @Test
    void museumHas95Donations() {
        assertThat(catalog.museum().size()).isEqualTo(95);
        assertThat(catalog.museum().all()).filteredOn(i -> i.kind() == MuseumItem.Kind.ARTIFACT).hasSize(42);
        assertThat(catalog.museum().all()).filteredOn(i -> i.kind() == MuseumItem.Kind.MINERAL).hasSize(53);
        assertThat(catalog.museum().find("578")).get().returns("Star Shards", MuseumItem::name);
        assertThat(catalog.museum().contains("102")).as("Lost Book is not a museum donation").isFalse();
    }

    @Test
    void fishCatalogSeparatesLegendaryFamily() {
        assertThat(catalog.fish().find("128")).get().returns("Pufferfish", Fish::name);
        assertThat(catalog.fish().find("163")).get().returns(Fish.FishType.LEGENDARY, Fish::type);
        assertThat(catalog.fish().all()).filteredOn(f -> !f.countsTowardCollection()).hasSize(5);
    }

    @Test
    void cookingHas81RecipesWithRecipeNames() {
        assertThat(catalog.cooking().size()).isEqualTo(81);
        assertThat(catalog.cooking().find("223")).get()
                .returns("Cookie", CookingRecipe::name)
                .returns("Cookies", CookingRecipe::recipeName);
        assertThat(catalog.cooking().all()).extracting(CookingRecipe::recipeName).doesNotHaveDuplicates();
    }

    @Test
    void everyEntryHasKoreanDetails() {
        var catalogs = new java.util.HashMap<String, List<? extends CatalogEntry>>(java.util.Map.of(
                "villagers", catalog.villagers().all(),
                "fish", catalog.fish().all(),
                "museum", catalog.museum().all(),
                "cooking", catalog.cooking().all(),
                "shipping", catalog.shipping().all(),
                "crafting", catalog.crafting().all(),
                "monsters", catalog.monsterGoals().all(),
                "crops", catalog.crops().all(),
                "buildings", catalog.buildings().all()));
        catalogs.put("achievements", catalog.achievements().all());
        catalogs.put("powers", catalog.powers().all());
        catalogs.forEach((name, entries) -> {
            var details = catalog.details().get(name);
            assertThat(entries).as(name).allSatisfy(entry -> {
                assertThat(details).as("%s details", name).containsKey(entry.id());
                assertThat(details.get(entry.id()).get("nameKo").asString()).as("%s %s nameKo", name, entry.id()).isNotBlank();
            });
        });
        assertThat(catalog.details().get("powers")).allSatisfy((id, details) -> {
            assertThat(details.get("descriptionKo").asString()).as(id).isNotBlank().doesNotContain("[", "{");
            assertThat(details.get("sourceKo").asString()).as(id).isNotBlank().doesNotContain("[", "{");
        });
        assertThat(catalog.details().get("fish").get("128").get("nameKo").asString()).isEqualTo("복어");
        assertThat(catalog.details().get("cooking").get("223").get("sources")).isNotEmpty();
        assertThat(catalog.details().get("crafting").get("Chest").get("nameKo").asString()).isEqualTo("보관함");
        assertThat(catalog.shipping().contains("24")).as("parsnip ships").isTrue();
        assertThat(catalog.shipping().contains("128")).as("fish have their own collection").isFalse();
        assertThat(catalog.crafting().contains("Wedding Ring")).isFalse();
        assertThat(catalog.monsterGoals().find("Slimes").orElseThrow().targets()).contains("Green Slime");
    }

    @Test
    void recipeIngredientsHaveItemIds() {
        var items = catalog.details().get("items");
        for (String recipes : List.of("crafting", "cooking")) {
            assertThat(catalog.details().get(recipes)).allSatisfy((recipe, details) ->
                    assertThat(details.get("ingredients")).as(recipe).isNotEmpty().allSatisfy(ingredient -> {
                        String id = ingredient.get("id").asString();
                        assertThat(ingredient.get("name").asString()).as(recipe).isNotBlank().doesNotContain("(");
                        if (!id.startsWith("-") && !id.startsWith("(BC)")) {
                            assertThat(items.get(id).asString()).as(recipe).isEqualTo(ingredient.get("name").asString());
                        }
                    }));
        }
        assertThat(catalog.details().get("crafting").get("Furnace").get("ingredients"))
                .extracting(i -> i.get("id").asString()).containsExactly("378", "390");
    }

    @Test
    void bundleItemsSayWhereAndWhenToGetThem() {
        var items = catalog.details().get("bundleItems");
        assertThat(items).allSatisfy((id, item) -> {
            assertThat(item.get("nameKo").asString()).as(id).isNotBlank();
            assertThat(item.get("sources")).as(id).isNotEmpty();
        });
        assertThat(items.get("24").get("seasons")).extracting(s -> s.asString()).containsExactly("spring");
        assertThat(items.get("388").has("seasons")).isFalse();
    }

    @Test
    void bundleRewardsHaveNames() {
        var rewards = catalog.details().get("bundleRewards");
        assertThat(rewards).isNotEmpty().allSatisfy((key, reward) -> {
            assertThat(key).matches("(O|BO) \\w+");
            assertThat(reward.get("nameKo").asString()).as(key).isNotBlank().doesNotContain("[");
            if (reward.has("recipe")) {
                assertThat(catalog.crafting().contains(reward.get("recipe").asString())).as(key).isTrue();
            }
        });
        assertThat(rewards.get("BO 12").get("recipe").asString()).isEqualTo("Keg");
    }

    @Test
    void cropsHaveGrowthAndPrices() {
        assertThat(catalog.crops().find("472")).get()
                .returns("24", Crop::harvestId)
                .returns(List.of("spring"), Crop::seasons)
                .returns(35, Crop::price)
                .returns(20, c -> c.seedPrices().get("SeedShop"));
        assertThat(catalog.crops().all()).allSatisfy(crop -> {
            assertThat(crop.phaseDays()).as(crop.id()).isNotEmpty().allMatch(days -> days > 0);
            assertThat(crop.seasons()).as(crop.id()).isNotEmpty();
            assertThat(crop.price()).as(crop.id()).isPositive();
            assertThat(crop.harvestMax()).as(crop.id()).isGreaterThanOrEqualTo(crop.harvestMin());
            assertThat(catalog.details().get("items")).as(crop.id()).containsKey(crop.harvestId());
        });
        assertThat(catalog.crops().find("473").orElseThrow().regrowDays()).as("green beans regrow").isEqualTo(3);
    }

    @Test
    void buildingUpgradesFormChains() {
        assertThat(catalog.buildings().find("Deluxe Coop").orElseThrow().upgradeFrom()).isEqualTo("Big Coop");
        assertThat(catalog.buildings().all()).allSatisfy(b -> {
            if (b.upgradeFrom() != null) {
                assertThat(catalog.buildings().contains(b.upgradeFrom())).as(b.id()).isTrue();
            }
            assertThat(b.materials()).as(b.id()).allSatisfy(m ->
                    assertThat(catalog.details().get("items")).as("%s material %s", b.id(), m.id()).containsKey(m.id()));
        });
    }

    @Test
    void fishDetailsHaveTheirSellPrice() {
        assertThat(catalog.fish().all()).allSatisfy(fish ->
                assertThat(catalog.details().get("fish").get(fish.id()).get("price").asInt()).as(fish.name())
                        .isPositive()
                        .isEqualTo(catalog.prices().get(fish.id()).get("price").asInt()));
    }

    @Test
    void pricesHaveNamesAndShops() {
        assertThat(catalog.prices()).isNotEmpty().allSatisfy((id, entry) ->
                assertThat(entry.get("nameKo").asString()).as(id).isNotBlank());
        assertThat(catalog.prices().get("24").get("price").asInt()).isEqualTo(35);
        assertThat(catalog.prices().get("472").get("shops")).isNotEmpty();
    }

    @Test
    void rejectsDuplicateIds() {
        var duplicated = List.of(new Villager("Abigail", "Abigail", true), new Villager("Abigail", "Abby", true));
        assertThatThrownBy(() -> new Catalog<>("villagers", duplicated))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("duplicate id 'Abigail'");
    }
}
