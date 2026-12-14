package com.valleylog.catalog;

/**
 * An item that can be donated to the museum.
 *
 * @param id unqualified object item id
 */
public record MuseumItem(String id, String name, Kind kind) implements CatalogEntry {

    public enum Kind { ARTIFACT, MINERAL }
}
