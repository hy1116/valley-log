package com.valleylog.catalog;

import java.util.List;
import java.util.Map;

/**
 * 씨앗으로 심는 작물과 이익 계산기에 필요한 값.
 *
 * @param id                 접두사 없는 씨앗 id(게임 Data/Crops의 키)
 * @param name               수확물의 영어 이름
 * @param harvestId          접두사 없는 수확물 id
 * @param seasons            밖에서 자라는 계절(spring, summer, fall, winter)
 * @param phaseDays          성장 단계별 일수. 모두 더하면 심은 날부터 첫 수확까지의 일수다
 * @param regrowDays         첫 수확 뒤 다음 수확까지의 일수. 한 번만 수확하면 0
 * @param harvestMin         한 번 수확할 때의 최소 개수
 * @param harvestMax         한 번 수확할 때의 최대 개수
 * @param extraHarvestChance 추가 수확이 나올 확률(성공하는 동안 되풀이하고, 최대 90%)
 * @param price              수확물의 기본 판매가
 * @param category           vegetable, fruit, flower 또는 other. 장인 물품과 경작인 보너스를 정한다
 * @param trellis            덩굴시렁에서 자란다(지나갈 수 없다)
 * @param paddy              쌀과 토란은 물가에서 더 빨리 자란다
 * @param seedPrices         상점 id(SeedShop, Joja, Sandy, EggFestival) → 씨앗 가격(골드)
 */
public record Crop(
        String id,
        String name,
        String harvestId,
        List<String> seasons,
        List<Integer> phaseDays,
        int regrowDays,
        int harvestMin,
        int harvestMax,
        double extraHarvestChance,
        int price,
        String category,
        boolean trellis,
        boolean paddy,
        Map<String, Integer> seedPrices) implements CatalogEntry {}
