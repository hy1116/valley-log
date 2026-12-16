package com.valleylog.catalog;

/**
 * 제작 레시피. 게임이 완벽 달성에서 빼는 결혼반지는 여기서도 뺀다.
 *
 * @param id   레시피 이름. 세이브는 배운 레시피와 제작 횟수를 이 이름으로 기록한다
 * @param name 레시피 이름
 */
public record CraftingRecipe(String id, String name) implements CatalogEntry {}
