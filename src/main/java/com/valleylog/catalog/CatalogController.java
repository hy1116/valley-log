package com.valleylog.catalog;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import tools.jackson.databind.JsonNode;

/** Read-only access to static game data for the frontend. */
@RestController
@RequestMapping("/api/catalog")
public class CatalogController {

    private final GameCatalog catalog;

    public CatalogController(GameCatalog catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/villagers")
    public List<Villager> villagers() {
        return catalog.villagers().all();
    }

    @GetMapping("/fish")
    public List<Fish> fish() {
        return catalog.fish().all();
    }

    @GetMapping("/museum")
    public List<MuseumItem> museum() {
        return catalog.museum().all();
    }

    @GetMapping("/cooking")
    public List<CookingRecipe> cooking() {
        return catalog.cooking().all();
    }

    @GetMapping("/shipping")
    public List<ShippingItem> shipping() {
        return catalog.shipping().all();
    }

    @GetMapping("/crafting")
    public List<CraftingRecipe> crafting() {
        return catalog.crafting().all();
    }

    @GetMapping("/monsters")
    public List<MonsterGoal> monsters() {
        return catalog.monsterGoals().all();
    }

    /** Crops planted from seeds, for the profit calculator. */
    @GetMapping("/crops")
    public List<Crop> crops() {
        return catalog.crops().all();
    }

    /** Farm buildings Robin builds, with costs and upgrades. */
    @GetMapping("/buildings")
    public List<FarmBuilding> buildings() {
        return catalog.buildings().all();
    }

    /** Every object's sell price and the shops that sell it, for the price search. */
    @GetMapping("/prices")
    public Map<String, JsonNode> prices() {
        return catalog.prices();
    }

    /** Korean names and how to obtain each entry, by catalog name then by entry id. */
    @GetMapping("/details")
    public Map<String, Map<String, JsonNode>> details() {
        return catalog.details();
    }
}
