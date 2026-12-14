package com.valleylog.catalog;

/**
 * An item that counts for the shipping collection (and perfection), by the game's own rule.
 *
 * @param id   unqualified object id; saves track shipped items by this id
 * @param name English item name
 */
public record ShippingItem(String id, String name) implements CatalogEntry {}
