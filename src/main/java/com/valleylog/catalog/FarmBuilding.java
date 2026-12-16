package com.valleylog.catalog;

import java.util.List;

/**
 * 로빈이 짓는 농장 건물(게임 Data/Buildings에서 Builder가 "Robin"인 것).
 *
 * @param id          세이브에 쓰인 건물 종류. 예: "Big Coop"
 * @param name        영어 이름
 * @param upgradeFrom 이 건물로 업그레이드되기 전의 건물 종류. 처음부터 지으면 null
 * @param price       골드
 * @param materials   재료마다 접두사 없는 아이템 id와 개수
 */
public record FarmBuilding(String id, String name, String upgradeFrom, int price, List<Material> materials) implements CatalogEntry {

    public record Material(String id, int count) {}
}
