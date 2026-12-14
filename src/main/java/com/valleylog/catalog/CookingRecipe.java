package com.valleylog.catalog;

/**
 * A cooking recipe, identified by the item it produces.
 *
 * @param id         unqualified object id of the dish; saves track cooked dishes by this id
 * @param name       dish name
 * @param recipeName recipe name; saves track learned recipes by this name (e.g. "Cookies" for Cookie)
 */
public record CookingRecipe(String id, String name, String recipeName) implements CatalogEntry {}
