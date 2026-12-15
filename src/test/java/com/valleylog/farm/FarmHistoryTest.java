package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.valleylog.farm.DayRecord.FarmerDay;
import com.valleylog.farm.FarmHistory.StoredDay;
import com.valleylog.farm.FarmSnapshot.GameDate;

class FarmHistoryTest {

    @Test
    void countsDaysFromTheFirstSpring() {
        assertThat(FarmHistory.dayIndex(new GameDate(1, "spring", 1))).isZero();
        assertThat(FarmHistory.dayIndex(new GameDate(1, "summer", 1))).isEqualTo(28);
        assertThat(FarmHistory.dayIndex(new GameDate(2, "winter", 28))).isEqualTo(223);
        assertThat(FarmHistory.dayIndex(new GameDate(1, "monsoon", 1))).as("unknown season").isNegative();
        assertThat(FarmHistory.dayIndex(new GameDate(Integer.MAX_VALUE, "spring", 1))).as("too late to record").isNegative();
    }

    @Test
    void incomeOfADayIncludesWhatWasShippedOvernight() {
        var days = FarmHistory.compare(List.of(
                new StoredDay(3, day(1000, 1200)),
                new StoredDay(4, day(5000, 5300)))).days();
        assertThat(days.get(0).income()).isEqualTo(4000);
        assertThat(days.get(1).income()).as("so far today").isEqualTo(300);
    }

    @Test
    void incomeCoversTheMissingDays() {
        var days = FarmHistory.compare(List.of(
                new StoredDay(3, day(1000, 1000)),
                new StoredDay(6, day(7000, 7000)))).days();
        assertThat(days.get(0).income()).isEqualTo(6000);
        assertThat(days.get(0).incomeDays()).isEqualTo(3);
    }

    @Test
    void incomeOfTheFirstDayIsUnknownWhenItsMorningWasMissed() {
        var afternoon = new DayRecord(1000, 1400, 1500, 1100, List.of(), null, List.of());
        assertThat(FarmHistory.compare(List.of(new StoredDay(3, afternoon))).days().getFirst().income()).isNull();
    }

    @Test
    void openingIsKeptUntilTheDayIsStartedOver() {
        DayRecord morning = at(600, 1000);
        DayRecord noon = at(1200, 1500).after(morning);
        assertThat(noon.opening()).isEqualTo(1000);
        assertThat(noon.earned()).isEqualTo(1500);

        // Quit without saving and loaded the same day again, with more earned on the night before.
        assertThat(at(600, 1200).after(noon).opening()).isEqualTo(1200);
    }

    @Test
    void leavesOutDaysOfATimeLineThePlayerWentBackFrom() {
        // Day 5 was played, then the player went back to day 3 and played day 4 and 6 without the mod on day 5.
        var kept = FarmHistory.withoutAbandoned(List.of(
                new StoredDay(3, day(100, 200)),
                new StoredDay(4, day(300, 300)),
                new StoredDay(5, day(9000, 9000)),
                new StoredDay(6, day(400, 500))));
        assertThat(kept).extracting(StoredDay::day).containsExactly(3, 4, 6);
    }

    @Test
    void listsWhatIsNewSinceTheRecordBefore() {
        var before = new DayRecord(0, 600, 600, 0, List.of("96"), List.of(1), List.of(
                farmer(42, List.of("128"), null, Map.of("Abigail", 2, "Robin", 1), Map.of("fishing", 3))));
        var after = new DayRecord(0, 600, 600, 0, List.of("96", "97"), List.of(1, 5), List.of(
                farmer(42, List.of("128", "129"), List.of("24"), Map.of("Abigail", 3, "Robin", 1), Map.of("fishing", 4)),
                farmer(43, List.of("130"), List.of(), Map.of("Sam", 1), Map.of())));
        var days = FarmHistory.compare(List.of(new StoredDay(3, before), new StoredDay(4, after))).days();

        var first = days.get(0);
        assertThat(first.newMuseum()).isEmpty();
        assertThat(first.farmers().getFirst().first()).isTrue();
        assertThat(first.farmers().getFirst().heartChanges()).containsOnlyKeys("Abigail", "Robin");

        var second = days.get(1);
        assertThat(second.newMuseum()).containsExactly("97");
        assertThat(second.newBundles()).containsExactly(5);
        var host = second.farmers().get(0);
        assertThat(host.newFish()).containsExactly("129");
        assertThat(host.newShipping()).as("unknown before").isEmpty();
        assertThat(host.shipping()).isEqualTo(1);
        assertThat(host.hearts()).isEqualTo(4);
        assertThat(host.heartChanges()).containsExactlyEntriesOf(Map.of("Abigail", 3));
        assertThat(host.newLevels()).containsExactlyEntriesOf(Map.of("fishing", 4));
        assertThat(second.farmers().get(1).first()).as("joined today").isTrue();
        assertThat(second.farmers().get(1).newFish()).isEmpty();
    }

    private static DayRecord day(long opening, long earned) {
        return new DayRecord(opening, 600, 2200, earned, List.of(), null, List.of());
    }

    private static DayRecord at(int time, long earned) {
        return new DayRecord(earned, time, time, earned, List.of(), null, List.of());
    }

    private static FarmerDay farmer(long id, List<String> fish, List<String> shipping, Map<String, Integer> hearts, Map<String, Integer> levels) {
        return new FarmerDay(id, 0, fish, List.of(), List.of(), shipping, hearts, levels);
    }
}
