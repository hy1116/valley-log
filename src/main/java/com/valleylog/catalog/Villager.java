package com.valleylog.catalog;

/**
 * A villager whose friendship is tracked.
 *
 * @param id           NPC internal name as it appears in the save file (e.g. "Abigail")
 * @param name         display name
 * @param marriageable whether the villager can be dated/married (hearts cap at 8 before a bouquet)
 */
public record Villager(String id, String name, boolean marriageable) implements CatalogEntry {

    public int maxHearts() {
        return marriageable ? 8 : 10;
    }
}
