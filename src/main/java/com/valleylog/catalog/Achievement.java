package com.valleylog.catalog;

import java.util.List;

/**
 * 게임의 업적.
 *
 * @param id      게임이 쓰는 번호. 예: "24"
 * @param hidden  게임이 달성하기 전에는 무엇인지 알려 주지 않는 업적
 * @param metric  진행도를 셀 수 있으면 무엇을 세는지, 아니면 null
 * @param count   필요한 수. null이면 세는 것 전체(예: 모든 요리)
 * @param targets {@link Metric#POLYCULTURE}와 {@link Metric#MONOCULTURE}가 세는 수확물 id. 나머지는 null
 */
public record Achievement(String id, String name, boolean hidden, Metric metric, Integer count, List<String> targets) implements CatalogEntry {

    /** 세는 방법은 게임 코드(Stats.checkFor…Achievements)와 같다. */
    public enum Metric {
        EARNED, MUSEUM, FRIENDS_5_HEARTS, FRIENDS_10_HEARTS, COOKED, CRAFTED, FISH_KINDS, FISH_CAUGHT, SHIPPED,
        /** 완료한 도움 필요함 요청과 특별 주문. */
        QUESTS,
        /** 농가 업그레이드 단계. */
        HOUSE,
        /** 15개 이상 출하한 작물의 종류. */
        POLYCULTURE,
        /** 가장 많이 출하한 작물의 개수. */
        MONOCULTURE
    }
}
