package com.valleylog.catalog;

/**
 * 게임 자체의 규칙에 따라 출하 도감(과 완벽 달성)에 들어가는 아이템.
 *
 * @param id   접두사 없는 아이템 id. 세이브는 출하한 아이템을 이 id로 기록한다
 * @param name 영어 아이템 이름
 */
public record ShippingItem(String id, String name) implements CatalogEntry {}
