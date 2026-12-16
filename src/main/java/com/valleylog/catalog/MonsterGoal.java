package com.valleylog.catalog;

import java.util.List;

/**
 * 모험가 길드의 몬스터 처치 목표.
 *
 * @param id      퀘스트 id. 예: "Slimes"
 * @param targets 처치 수를 세는 몬스터의 내부 이름. 세이브에 기록되는 이름과 같다
 * @param count   필요한 처치 수
 */
public record MonsterGoal(String id, String name, List<String> targets, int count) implements CatalogEntry {}
