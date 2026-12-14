package com.valleylog.catalog;

/**
 * @param id   unqualified object item id (e.g. "128" for Pufferfish)
 * @param type how the fish is obtained; used to decide which fish count toward collections
 */
public record Fish(String id, String name, FishType type) implements CatalogEntry {

    public enum FishType {
        /** Caught with a rod. */
        ROD,
        /** Caught with a crab pot. */
        CRAB_POT,
        /** One of the five original legendary fish. */
        LEGENDARY,
        /** Legendary fish from the "Extended Family" quest; not required for collections. */
        LEGENDARY_FAMILY
    }

    /** Whether catching this fish counts toward the fishing collection (Master Angler). */
    public boolean countsTowardCollection() {
        return type != FishType.LEGENDARY_FAMILY;
    }
}
