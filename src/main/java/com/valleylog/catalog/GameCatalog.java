package com.valleylog.catalog;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * 시작할 때 {@code classpath:catalog/*.json}에서 불러오는 정적 스타듀밸리 게임 데이터.
 * 파일이 없거나 id가 겹치면 바로 실패한다.
 *
 * <p>{@code catalog/details/*.json}에는 항목 id별 표시 데이터(한국어 이름, 얻는 방법)가 있고, 게임 파일에서
 * {@code tools/CatalogGen}으로 만든다. 서버는 내용을 읽지 않고 프론트엔드에 그대로 넘긴다.
 */
@Component
public class GameCatalog {

    private final Catalog<Villager> villagers;
    private final Catalog<Fish> fish;
    private final Catalog<MuseumItem> museum;
    private final Catalog<CookingRecipe> cooking;
    private final Catalog<ShippingItem> shipping;
    private final Catalog<CraftingRecipe> crafting;
    private final Catalog<MonsterGoal> monsterGoals;
    private final Catalog<Achievement> achievements;
    private final Catalog<Power> powers;
    private final Catalog<Crop> crops;
    private final Catalog<FarmBuilding> buildings;
    private final Map<String, Map<String, JsonNode>> details;
    private final Map<String, JsonNode> prices;

    public GameCatalog(JsonMapper jsonMapper) {
        this.villagers = load(jsonMapper, "villagers", new TypeReference<>() {});
        this.fish = load(jsonMapper, "fish", new TypeReference<>() {});
        this.museum = load(jsonMapper, "museum", new TypeReference<>() {});
        this.cooking = load(jsonMapper, "cooking", new TypeReference<>() {});
        this.shipping = load(jsonMapper, "shipping", new TypeReference<>() {});
        this.crafting = load(jsonMapper, "crafting", new TypeReference<>() {});
        this.monsterGoals = load(jsonMapper, "monsters", new TypeReference<>() {});
        this.achievements = load(jsonMapper, "achievements", new TypeReference<>() {});
        this.powers = load(jsonMapper, "powers", new TypeReference<>() {});
        this.crops = load(jsonMapper, "crops", new TypeReference<>() {});
        this.buildings = load(jsonMapper, "buildings", new TypeReference<>() {});
        // 크고 가격 검색에만 쓰므로, 모든 페이지가 불러오는 상세 정보에는 넣지 않는다.
        this.prices = loadJsonMap(jsonMapper, "catalog/prices.json");
        this.details = Map.ofEntries(
                Map.entry("villagers", loadDetails(jsonMapper, "villagers")),
                Map.entry("fish", loadDetails(jsonMapper, "fish")),
                Map.entry("museum", loadDetails(jsonMapper, "museum")),
                Map.entry("cooking", loadDetails(jsonMapper, "cooking")),
                Map.entry("shipping", loadDetails(jsonMapper, "shipping")),
                Map.entry("crafting", loadDetails(jsonMapper, "crafting")),
                Map.entry("monsters", loadDetails(jsonMapper, "monsters")),
                Map.entry("achievements", loadDetails(jsonMapper, "achievements")),
                Map.entry("powers", loadDetails(jsonMapper, "powers")),
                Map.entry("crops", loadDetails(jsonMapper, "crops")),
                Map.entry("buildings", loadDetails(jsonMapper, "buildings")),
                // 세이브마다 다른 마을회관 꾸러미에 쓰는 이름: 아이템 id별, 꾸러미 이름별.
                Map.entry("items", loadDetails(jsonMapper, "items")),
                Map.entry("bundles", loadDetails(jsonMapper, "bundles")),
                // 꾸러미가 요구하는 것 중 물고기·요리·박물관 아이템이 아닌 것을 얻는 방법.
                Map.entry("bundleItems", loadDetails(jsonMapper, "bundleItems")),
                // 꾸러미 보상, 종류와 id별("BO 12", "O 621").
                Map.entry("bundleRewards", loadDetails(jsonMapper, "bundleRewards")));
    }

    public Catalog<Villager> villagers() {
        return villagers;
    }

    public Catalog<Fish> fish() {
        return fish;
    }

    public Catalog<MuseumItem> museum() {
        return museum;
    }

    public Catalog<CookingRecipe> cooking() {
        return cooking;
    }

    public Catalog<ShippingItem> shipping() {
        return shipping;
    }

    public Catalog<CraftingRecipe> crafting() {
        return crafting;
    }

    public Catalog<MonsterGoal> monsterGoals() {
        return monsterGoals;
    }

    public Catalog<Achievement> achievements() {
        return achievements;
    }

    public Catalog<Power> powers() {
        return powers;
    }

    public Catalog<Crop> crops() {
        return crops;
    }

    public Catalog<FarmBuilding> buildings() {
        return buildings;
    }

    /**
     * 표시용 상세 정보. 카탈로그 이름("villagers", "fish", "museum", "cooking", "shipping", "crafting", "monsters", "achievements", "powers",
     * "crops", "buildings"), 그다음 항목 id로 찾는다. 한국어 이름은 "items"(아이템 id별)와 "bundles"(꾸러미 이름별)에, 꾸러미가 요구하는 다른 아이템은
     * "bundleItems"(아이템 id별)에, 꾸러미 보상은 "bundleRewards"(종류와 id별, 예: "BO 12")에 있다.
     */
    public Map<String, Map<String, JsonNode>> details() {
        return details;
    }

    /**
     * 접두사 없는 id별로 모든 아이템의 기본 판매가와 파는 상점: {@code nameKo}, {@code name}, {@code price},
     * {@code category}, {@code shops}({@code shop}과 함께 {@code price}, 또는 {@code trade}와 {@code tradeCount}가 있고,
     * 가격이 무작위면 둘 다 없다. 어느 해부터만 팔면 {@code fromYear}가 있다).
     * {@code tools/CatalogGen}으로 만든다.
     */
    public Map<String, JsonNode> prices() {
        return prices;
    }

    private static <T extends CatalogEntry> Catalog<T> load(JsonMapper mapper, String name, TypeReference<List<T>> type) {
        var resource = new ClassPathResource("catalog/" + name + ".json");
        try (InputStream in = resource.getInputStream()) {
            return new Catalog<>(name, mapper.readValue(in, type));
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to load catalog '" + name + "'", e);
        }
    }

    private static Map<String, JsonNode> loadDetails(JsonMapper mapper, String name) {
        return loadJsonMap(mapper, "catalog/details/" + name + ".json");
    }

    private static Map<String, JsonNode> loadJsonMap(JsonMapper mapper, String path) {
        try (InputStream in = new ClassPathResource(path).getInputStream()) {
            return Map.copyOf(mapper.readValue(in, new TypeReference<LinkedHashMap<String, JsonNode>>() {}));
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to load " + path, e);
        }
    }
}
