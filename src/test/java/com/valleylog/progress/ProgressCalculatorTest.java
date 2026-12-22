package com.valleylog.progress;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.Test;

import com.valleylog.catalog.GameCatalog;
import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.FarmerData;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.farm.FarmSnapshot.ModCrop;
import com.valleylog.farm.FarmSnapshot.ModVillager;
import com.valleylog.progress.SaveProgress.AchievementProgress;
import com.valleylog.progress.SaveProgress.FarmerProgress;
import com.valleylog.progress.SaveProgress.Friendship;
import com.valleylog.progress.SaveProgress.MonsterGoalProgress;
import com.valleylog.save.SaveFileParser;

import tools.jackson.databind.json.JsonMapper;

class ProgressCalculatorTest {

    private final GameCatalog catalog = new GameCatalog(JsonMapper.builder().build());
    private final ProgressCalculator calculator = new ProgressCalculator(catalog);

    @Test
    void calculatesProgressFromSave() throws IOException {
        SaveProgress progress;
        try (InputStream in = getClass().getResourceAsStream("/saves/v16_coop.xml")) {
            progress = calculator.calculate(new SaveFileParser(catalog).parse(in));
        }

        assertThat(progress.museum().completed()).isEqualTo(3);
        assertThat(progress.museum().total()).isEqualTo(95);
        assertThat(progress.museum().completedIds()).containsExactly("96", "60", "578"); // 카탈로그 순서

        FarmerProgress host = progress.farmers().getFirst();
        // 복어, 전설의 물고기, 망둥이는 세고, 전설 가족인 크림슨피시의 아들은 세지 않는다.
        assertThat(host.fish().completedIds()).containsExactly("128", "Goby", "163");
        assertThat(host.fish().total()).isEqualTo(65);

        assertThat(host.friendships()).hasSize(34); // 카탈로그의 모든 주민. Marlon은 무시한다
        assertThat(host.friendships()).filteredOn(f -> f.villagerId().equals("Abigail")).singleElement()
                .returns(8, Friendship::hearts)
                .returns(8, Friendship::maxHearts);
        assertThat(host.friendships()).filteredOn(f -> f.villagerId().equals("Lewis")).singleElement()
                .returns(3, Friendship::hearts)
                .returns(10, Friendship::maxHearts);
        assertThat(host.friendships()).filteredOn(f -> f.villagerId().equals("Sam")).singleElement()
                .returns(0, Friendship::points);

        assertThat(progress.farmers().get(1).fish().completedIds()).containsExactly("715");

        // 요리함: Fried Egg, Cookie. 배운 레시피: Fried Egg, Salad, Cookies("Cookies" → 요리 223).
        assertThat(host.cooking().cooked().completedIds()).containsExactly("194", "223");
        assertThat(host.cooking().cooked().total()).isEqualTo(81);
        assertThat(host.cooking().knownIds()).containsExactly("194", "196", "223");
        assertThat(progress.farmers().get(1).cooking().cooked().completed()).isZero();

        // 파스닙과 나무는 출하로 세고, 복어는 세지 않는다(물고기는 자체 도감이 있다).
        assertThat(host.shipping().completedIds()).containsExactly("24", "388");
        assertThat(host.shipping().total()).isEqualTo(154);
        // 스프링클러는 배웠지만 제작한 적이 없고, 결혼반지는 세지 않는다.
        assertThat(host.crafting().crafted().completedIds()).containsExactly("Chest");
        assertThat(host.crafting().knownIds()).containsExactlyInAnyOrder("Chest", "Sprinkler");
        assertThat(host.monsterGoals()).filteredOn(g -> g.id().equals("Slimes")).singleElement()
                .returns(1000, MonsterGoalProgress::kills)
                .returns(true, MonsterGoalProgress::complete);
        assertThat(host.monsterGoals()).filteredOn(g -> g.id().equals("Bats")).singleElement()
                .returns(12, MonsterGoalProgress::kills)
                .returns(false, MonsterGoalProgress::complete);
        // 카탈로그 순서. 호스트의 해골 열쇠는 일꾼도 함께 쓴다.
        assertThat(host.powers().completedIds()).containsExactly("SkullKey", "BearPaw", "Book_Void");
        assertThat(host.powers().total()).isEqualTo(36);
        assertThat(progress.farmers().get(1).powers().completedIds()).containsExactly("SkullKey");
        // 달성 여부는 세이브의 기록(6, 0)을 따르고, 나머지는 얼마나 했는지 센다.
        assertThat(host.achievements()).hasSize(39);
        assertThat(host.achievements()).filteredOn(AchievementProgress::achieved).extracting(AchievementProgress::id).containsExactly("0", "6");
        assertThat(host.achievements()).contains(
                new AchievementProgress("3", false, 480_000L, 1_000_000L),
                new AchievementProgress("15", false, 2L, 10L),
                new AchievementProgress("17", false, 2L, 81L),
                new AchievementProgress("19", false, 2L, 2L),
                new AchievementProgress("24", false, 3L, 10L),
                // 전설 가족(898)은 마릿수에서도 뺀다.
                new AchievementProgress("27", false, 6L, 100L),
                new AchievementProgress("28", false, 3L, 40L),
                new AchievementProgress("29", false, 12L, 10L),
                new AchievementProgress("30", false, 12L, 40L),
                new AchievementProgress("40", false, null, null));
        // 일꾼의 세이브에는 업적이 없어서 달성 여부를 모르고, 농가 단계도 모른다.
        assertThat(progress.farmers().get(1).achievements()).contains(
                new AchievementProgress("0", null, 15_000L, 15_000L),
                new AchievementProgress("18", null, null, null),
                new AchievementProgress("29", null, null, null));
        assertThat(progress.weather()).isEqualTo("rainy");
        assertThat(progress.timeOfDay()).as("unknown for save imports").isNull();
        assertThat(progress.itemsOwned()).as("chests are not read from saves").isNull();
        assertThat(progress.modFish()).as("unknown for save imports").isNull();
        assertThat(host.modFishCaught()).isNull();
        assertThat(host.modFriendships()).as("unknown for save imports").isNull();
    }

    @Test
    void listsVillagersFromOtherModsApartFromTheCatalog() {
        var farmer = new FarmerData(1, "Hana", true, 0, 0, Map.of(), Map.of("Sophia", 1000, "Victor", 2600, "Abigail", 500),
                null, null, null, null, null, null, null, null, null, null, null, null, null, null);
        // 기본 게임 주민도 오지만 위의 목록에 이미 있다. 만난 적 없는 주민은 점수가 없다.
        var save = new FarmSnapshot(null, null, null, new GameDate(1, "spring", 1), List.of(farmer), Set.of(), null, null, null, null,
                null, null, null, null, null, null, null, null, null, null, null, null, null, null,
                Map.of("Victor", new ModVillager("빅터", true), "Sophia", new ModVillager("소피아", true),
                        "Lance", new ModVillager("랜스", false), "Abigail", new ModVillager("애비게일", true)), null, null);

        FarmerProgress hana = calculator.calculate(save).farmers().getFirst();

        assertThat(hana.modFriendships()).containsExactly(
                new Friendship("Lance", "랜스", 0, 0, 10),
                new Friendship("Victor", "빅터", 2600, 10, 8),
                new Friendship("Sophia", "소피아", 1000, 4, 8));
        assertThat(hana.friendships()).as("the catalog list stays the game's own").extracting(Friendship::villagerId)
                .doesNotContain("Sophia", "Victor", "Lance");
    }

    @Test
    void listsFishFromOtherModsApartFromTheCatalog() {
        String bonefish = "FlashShifter.StardewValleyExpandedCP_Bonefish";
        String lunaloo = "FlashShifter.StardewValleyExpandedCP_Baby_Lunaloo";
        var farmer = new FarmerData(1, "Hana", true, 0, 0, Map.of(bonefish, 2, "128", 1), Map.of(),
                null, null, null, null, null, null, null, null, null, null, null, null, null, null);
        // 망둥이처럼 id가 숫자가 아닌 기본 게임 물고기도 오지만 다른 모드의 물고기로 보여 주지 않는다.
        var save = new FarmSnapshot(null, null, null, new GameDate(1, "spring", 1), List.of(farmer), Set.of(), null, null, null, null,
                null, null, null, null, null, null, null, null, null, null, null, null,
                Map.of(bonefish, "뼈고기", lunaloo, "아기 루나루", "Goby", "망둥이", "SeaJelly", "바다 해파리"), null, null, null, null);

        SaveProgress progress = calculator.calculate(save);

        assertThat(progress.modFish()).containsOnlyKeys(bonefish, lunaloo).containsEntry(bonefish, "뼈고기");
        FarmerProgress hana = progress.farmers().getFirst();
        assertThat(hana.modFishCaught()).containsExactly(bonefish);
        assertThat(hana.fish().completedIds()).as("the catalog count stays the game's own").containsExactly("128");
    }

    @Test
    void passesCropsFromOtherModsToTheProfitTable() {
        var cucumber = new ModCrop("FlashShifter.StardewValleyExpandedCP_Cucumber_Seed", "오이", "FlashShifter.StardewValleyExpandedCP_Cucumber",
                List.of("spring"), List.of(1, 2, 2, 2), 0, 1, 1, 0, 70, "vegetable", false, false, Map.of("Joja", 63));
        // 당근 씨앗처럼 id가 숫자가 아닌 기본 게임 작물도 오지만 카탈로그에 이미 있다.
        var carrot = new ModCrop("CarrotSeeds", "당근", "Carrot", List.of("spring"), List.of(1, 1, 1), 0, 1, 1, 0, 35, "vegetable",
                false, false, Map.of());
        var farmer = new FarmerData(1, "Hana", true, 0, 0, Map.of(), Map.of(),
                null, null, null, null, null, null, null, null, null, null, null, null, null, null);
        var save = new FarmSnapshot(null, null, null, new GameDate(1, "spring", 1), List.of(farmer), Set.of(), null, null, null, null,
                null, null, null, null, null, null, null, null, null, null, null, null, null, List.of(cucumber, carrot), null, null, null);

        assertThat(calculator.calculate(save).modCrops()).containsExactly(cucumber);
    }
}
