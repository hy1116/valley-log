package com.valleylog.farm;

import java.util.Set;

import com.valleylog.farm.FarmSnapshot.Skill;
import com.valleylog.farm.FarmSnapshot.Skills;
import com.valleylog.progress.CollectionProgress;
import com.valleylog.progress.SaveProgress;
import com.valleylog.progress.SaveProgress.FarmerProgress;

/**
 * 숫자 목표가 세는 것. 모두 이미 받는 스냅샷으로 계산한다. 화면의 goals.ts(COUNT_GOALS)와 같은 규칙을 쓴다.
 */
final class CountGoals {

    static final String SECTION = "count";

    static final Set<String> METRICS = Set.of("money", "earned", "farming", "foraging", "fishing", "mining", "combat",
            "fish", "cooking", "crafting", "shipping", "museum", "friends", "walnuts", "achievements");

    /** 돈 목표의 한도. 게임의 돈은 long이지만 이보다 큰 목표는 실수다. */
    private static final long MAX_MONEY = 10_000_000_000_000L;
    private static final int MAX_SKILL_LEVEL = 10;
    /** 기본 게임의 황금 호두. 모드가 늘렸으면 찾은 수까지 받는다. */
    private static final int WALNUTS = 130;

    private CountGoals() {}

    /** 지금 값. 알 수 없거나(오래된 모드) 없는 것이면 null. */
    static Long value(String metric, SaveProgress progress, FarmerProgress farmer) {
        return switch (metric) {
            case "money" -> farmer.money();
            case "earned" -> farmer.totalMoneyEarned();
            case "farming", "foraging", "fishing", "mining", "combat" -> farmer.skills() == null ? null : (long) skill(farmer.skills(), metric).level();
            case "fish" -> completed(farmer.fish());
            case "cooking" -> completed(farmer.cooking().cooked());
            case "crafting" -> farmer.crafting() == null ? null : completed(farmer.crafting().crafted());
            case "shipping" -> completed(farmer.shipping());
            case "museum" -> completed(progress.museum());
            case "friends" -> farmer.friendships().stream().filter(f -> f.hearts() >= f.maxHearts()).count();
            case "walnuts" -> progress.goldenWalnuts() == null ? null : (long) progress.goldenWalnuts().found();
            // 1.6.0까지의 모드는 받은 업적을 보내지 않는다(achieved가 모두 null).
            case "achievements" -> farmer.achievements() == null || farmer.achievements().stream().allMatch(a -> a.achieved() == null) ? null
                    : farmer.achievements().stream().filter(a -> Boolean.TRUE.equals(a.achieved())).count();
            default -> null;
        };
    }

    /** 정할 수 있는 가장 큰 목표. */
    static long max(String metric, SaveProgress progress, FarmerProgress farmer) {
        return switch (metric) {
            case "farming", "foraging", "fishing", "mining", "combat" -> MAX_SKILL_LEVEL;
            case "fish" -> farmer.fish().total();
            case "cooking" -> farmer.cooking().cooked().total();
            case "crafting" -> farmer.crafting() == null ? 0 : farmer.crafting().crafted().total();
            case "shipping" -> farmer.shipping() == null ? 0 : farmer.shipping().total();
            case "museum" -> progress.museum().total();
            case "friends" -> farmer.friendships().size();
            case "walnuts" -> Math.max(WALNUTS, progress.goldenWalnuts() == null ? 0 : progress.goldenWalnuts().found());
            case "achievements" -> farmer.achievements() == null ? 0 : farmer.achievements().size();
            default -> MAX_MONEY;
        };
    }

    private static Long completed(CollectionProgress collection) {
        return collection == null ? null : (long) collection.completed();
    }

    private static Skill skill(Skills skills, String metric) {
        return switch (metric) {
            case "farming" -> skills.farming();
            case "foraging" -> skills.foraging();
            case "fishing" -> skills.fishing();
            case "mining" -> skills.mining();
            default -> skills.combat();
        };
    }
}
