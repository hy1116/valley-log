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
 * Static Stardew Valley game data loaded from {@code classpath:catalog/*.json} at startup.
 * Fails fast if a file is missing or contains duplicate ids.
 *
 * <p>{@code catalog/details/*.json} hold display data per entry id (Korean names, how to obtain), generated from
 * the game files by {@code tools/CatalogGen}. The server passes them through to the frontend without reading them.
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
        this.crops = load(jsonMapper, "crops", new TypeReference<>() {});
        this.buildings = load(jsonMapper, "buildings", new TypeReference<>() {});
        // Large and only for the price search, so not part of the details every page loads.
        this.prices = loadJsonMap(jsonMapper, "catalog/prices.json");
        this.details = Map.ofEntries(
                Map.entry("villagers", loadDetails(jsonMapper, "villagers")),
                Map.entry("fish", loadDetails(jsonMapper, "fish")),
                Map.entry("museum", loadDetails(jsonMapper, "museum")),
                Map.entry("cooking", loadDetails(jsonMapper, "cooking")),
                Map.entry("shipping", loadDetails(jsonMapper, "shipping")),
                Map.entry("crafting", loadDetails(jsonMapper, "crafting")),
                Map.entry("monsters", loadDetails(jsonMapper, "monsters")),
                Map.entry("crops", loadDetails(jsonMapper, "crops")),
                Map.entry("buildings", loadDetails(jsonMapper, "buildings")),
                // Names for community center bundles, which come from each save: by item id, and by bundle name.
                Map.entry("items", loadDetails(jsonMapper, "items")),
                Map.entry("bundles", loadDetails(jsonMapper, "bundles")),
                // How to obtain what bundles ask for, other than fish, dishes and museum items.
                Map.entry("bundleItems", loadDetails(jsonMapper, "bundleItems")),
                // What bundles give, by type and id ("BO 12", "O 621").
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

    public Catalog<Crop> crops() {
        return crops;
    }

    public Catalog<FarmBuilding> buildings() {
        return buildings;
    }

    /**
     * Display details by catalog name ("villagers", "fish", "museum", "cooking", "shipping", "crafting", "monsters", "crops", "buildings"), then by entry id; plus Korean
     * names under "items" (by item id) and "bundles" (by bundle name), and the other items bundles ask for under
     * "bundleItems" (by item id) and what bundles give under "bundleRewards" (by type and id, e.g. "BO 12").
     */
    public Map<String, Map<String, JsonNode>> details() {
        return details;
    }

    /**
     * Every object's base sell price and the shops that sell it, by unqualified id: {@code nameKo}, {@code name},
     * {@code price}, {@code category} and {@code shops} ({@code shop} with {@code price}, or {@code trade} and
     * {@code tradeCount}, or neither when the price is random; {@code fromYear} when sold only from that year on).
     * Generated by {@code tools/CatalogGen}.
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
