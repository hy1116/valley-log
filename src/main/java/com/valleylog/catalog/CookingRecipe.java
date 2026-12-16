package com.valleylog.catalog;

/**
 * 요리 레시피. 만들어지는 아이템으로 구분한다.
 *
 * @param id         접두사 없는 요리 아이템 id. 세이브는 만든 요리를 이 id로 기록한다
 * @param name       요리 이름
 * @param recipeName 레시피 이름. 세이브는 배운 레시피를 이 이름으로 기록한다(예: Cookie의 레시피는 "Cookies")
 */
public record CookingRecipe(String id, String name, String recipeName) implements CatalogEntry {}
