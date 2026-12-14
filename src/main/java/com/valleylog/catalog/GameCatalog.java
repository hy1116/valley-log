package com.valleylog.catalog;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Static Stardew Valley game data loaded from {@code classpath:catalog/*.json} at startup.
 * Fails fast if a file is missing or contains duplicate ids.
 */
@Component
public class GameCatalog {

    private final Catalog<Villager> villagers;
    private final Catalog<Fish> fish;
    private final Catalog<MuseumItem> museum;
    private final Catalog<CookingRecipe> cooking;

    public GameCatalog(JsonMapper jsonMapper) {
        this.villagers = load(jsonMapper, "villagers", new TypeReference<>() {});
        this.fish = load(jsonMapper, "fish", new TypeReference<>() {});
        this.museum = load(jsonMapper, "museum", new TypeReference<>() {});
        this.cooking = load(jsonMapper, "cooking", new TypeReference<>() {});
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

    private static <T extends CatalogEntry> Catalog<T> load(JsonMapper mapper, String name, TypeReference<List<T>> type) {
        var resource = new ClassPathResource("catalog/" + name + ".json");
        try (InputStream in = resource.getInputStream()) {
            return new Catalog<>(name, mapper.readValue(in, type));
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to load catalog '" + name + "'", e);
        }
    }
}
