package com.valleylog.farm;

import java.util.List;
import java.util.Map;

/** 게임 속 날짜별 농장 성장 기록, 오래된 순. 모드가 돌지 않은 날은 빠져 있다. */
public record HistoryView(List<Day> days) {

    /**
     * @param day        1년차 봄 1일을 0으로 센 일수
     * @param earned     농장이 지금까지 번 총액
     * @param income     이날부터 다음 기록(없으면 지금)까지 번 돈. 첫날을 도중부터 봤으면 null
     * @param incomeDays {@code income}이 포함하는 일수. 다음 날들의 기록이 없으면 1보다 크다
     * @param museum     기증한 아이템 수
     * @param bundles    완료한 꾸러미 수. 모르면 null
     * @param newMuseum  다른 "new" 필드처럼 앞 기록 이후에 기증한 id
     * @param newBundles 완료한 꾸러미 번호
     */
    public record Day(
            int day,
            long earned,
            Long income,
            int incomeDays,
            int museum,
            Integer bundles,
            List<String> newMuseum,
            List<Integer> newBundles,
            List<FarmerDay> farmers) {}

    /**
     * @param uniqueId     게임 속 농부 id
     * @param crafting     {@code shipping}처럼 모르면 null
     * @param hearts       모든 주민의 하트 합
     * @param heartChanges 주민 id → 하트. 앞 기록 이후 바뀐 주민만 담고, 첫 기록에는 모두 담는다
     * @param first        비교할 앞 기록이 없어서 "새로" 한 것도 없다
     * @param newLevels    기술 → 도달한 레벨
     */
    public record FarmerDay(
            long uniqueId,
            long money,
            int fish,
            int cooking,
            Integer crafting,
            Integer shipping,
            int hearts,
            Map<String, Integer> heartChanges,
            boolean first,
            List<String> newFish,
            List<String> newCooking,
            List<String> newCrafting,
            List<String> newShipping,
            Map<String, Integer> newLevels) {}
}
