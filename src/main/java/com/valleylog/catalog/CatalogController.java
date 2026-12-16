package com.valleylog.catalog;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import tools.jackson.databind.JsonNode;

/** 프론트엔드가 쓰는 정적 게임 데이터. 읽기만 할 수 있다. */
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

    @GetMapping("/achievements")
    public List<Achievement> achievements() {
        return catalog.achievements().all();
    }

    /** 게임 메뉴의 "특별 아이템 및 능력". */
    @GetMapping("/powers")
    public List<Power> powers() {
        return catalog.powers().all();
    }

    /** 씨앗으로 심는 작물. 이익 계산기에서 쓴다. */
    @GetMapping("/crops")
    public List<Crop> crops() {
        return catalog.crops().all();
    }

    /** 로빈이 짓는 농장 건물과 비용, 업그레이드. */
    @GetMapping("/buildings")
    public List<FarmBuilding> buildings() {
        return catalog.buildings().all();
    }

    /** 가격 검색에 쓰는 모든 아이템의 판매가와 파는 상점. */
    @GetMapping("/prices")
    public Map<String, JsonNode> prices() {
        return catalog.prices();
    }

    /** 한국어 이름과 얻는 방법. 카탈로그 이름, 그다음 항목 id로 찾는다. */
    @GetMapping("/details")
    public Map<String, Map<String, JsonNode>> details() {
        return catalog.details();
    }
}
