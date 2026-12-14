package com.valleylog.catalog;

import java.util.List;

/**
 * A Monster Eradication Goal of the Adventurer's Guild.
 *
 * @param id      quest id, e.g. "Slimes"
 * @param targets internal monster names whose kills count, as saves track them
 * @param count   kills needed
 */
public record MonsterGoal(String id, String name, List<String> targets, int count) implements CatalogEntry {}
