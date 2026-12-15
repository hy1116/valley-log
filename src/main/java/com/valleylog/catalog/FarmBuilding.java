package com.valleylog.catalog;

import java.util.List;

/**
 * A farm building Robin builds (the game's Data/Buildings with Builder "Robin").
 *
 * @param id          building type as saves name it, e.g. "Big Coop"
 * @param name        English name
 * @param upgradeFrom building type this one is an upgrade of; null when built from scratch
 * @param price       gold
 * @param materials   unqualified item id and count of each material
 */
public record FarmBuilding(String id, String name, String upgradeFrom, int price, List<Material> materials) implements CatalogEntry {

    public record Material(String id, int count) {}
}
