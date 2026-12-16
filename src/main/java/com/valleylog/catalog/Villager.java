package com.valleylog.catalog;

/**
 * 호감도를 추적하는 주민.
 *
 * @param id           세이브 파일에 나오는 NPC 내부 이름(예: "Abigail")
 * @param name         표시 이름
 * @param marriageable 연애·결혼할 수 있는지(꽃다발을 주기 전에는 하트가 8에서 멈춘다)
 */
public record Villager(String id, String name, boolean marriageable) implements CatalogEntry {

    public int maxHearts() {
        return marriageable ? 8 : 10;
    }
}
