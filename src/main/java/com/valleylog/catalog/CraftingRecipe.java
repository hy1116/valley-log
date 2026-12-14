package com.valleylog.catalog;

/**
 * A crafting recipe. The Wedding Ring is left out, as the game leaves it out of perfection.
 *
 * @param id   recipe name; saves track learned recipes and times crafted by this name
 * @param name recipe name
 */
public record CraftingRecipe(String id, String name) implements CatalogEntry {}
