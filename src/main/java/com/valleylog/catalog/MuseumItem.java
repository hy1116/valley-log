package com.valleylog.catalog;

/**
 * 박물관에 기증할 수 있는 아이템.
 *
 * @param id 접두사 없는 아이템 id
 */
public record MuseumItem(String id, String name, Kind kind) implements CatalogEntry {

    public enum Kind { ARTIFACT, MINERAL }
}
