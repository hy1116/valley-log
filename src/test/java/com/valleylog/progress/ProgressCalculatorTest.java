package com.valleylog.progress;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;

import org.junit.jupiter.api.Test;

import com.valleylog.catalog.GameCatalog;
import com.valleylog.progress.SaveProgress.FarmerProgress;
import com.valleylog.progress.SaveProgress.Friendship;
import com.valleylog.progress.SaveProgress.MonsterGoalProgress;
import com.valleylog.save.SaveFileParser;

import tools.jackson.databind.json.JsonMapper;

class ProgressCalculatorTest {

    private final ProgressCalculator calculator = new ProgressCalculator(new GameCatalog(JsonMapper.builder().build()));

    @Test
    void calculatesProgressFromSave() throws IOException {
        SaveProgress progress;
        try (InputStream in = getClass().getResourceAsStream("/saves/v16_coop.xml")) {
            progress = calculator.calculate(new SaveFileParser().parse(in));
        }

        assertThat(progress.museum().completed()).isEqualTo(3);
        assertThat(progress.museum().total()).isEqualTo(95);
        assertThat(progress.museum().completedIds()).containsExactly("96", "60", "578"); // catalog order

        FarmerProgress host = progress.farmers().getFirst();
        // Pufferfish, Legend and Goby count; Son of Crimsonfish (legendary family) does not.
        assertThat(host.fish().completedIds()).containsExactly("128", "Goby", "163");
        assertThat(host.fish().total()).isEqualTo(65);

        assertThat(host.friendships()).hasSize(34); // every catalog villager, Marlon is ignored
        assertThat(host.friendships()).filteredOn(f -> f.villagerId().equals("Abigail")).singleElement()
                .returns(8, Friendship::hearts)
                .returns(8, Friendship::maxHearts);
        assertThat(host.friendships()).filteredOn(f -> f.villagerId().equals("Lewis")).singleElement()
                .returns(3, Friendship::hearts)
                .returns(10, Friendship::maxHearts);
        assertThat(host.friendships()).filteredOn(f -> f.villagerId().equals("Sam")).singleElement()
                .returns(0, Friendship::points);

        assertThat(progress.farmers().get(1).fish().completedIds()).containsExactly("715");

        // Cooked: Fried Egg, Cookie. Known recipes: Fried Egg, Salad, Cookies ("Cookies" → dish 223).
        assertThat(host.cooking().cooked().completedIds()).containsExactly("194", "223");
        assertThat(host.cooking().cooked().total()).isEqualTo(81);
        assertThat(host.cooking().knownIds()).containsExactly("194", "196", "223");
        assertThat(progress.farmers().get(1).cooking().cooked().completed()).isZero();

        // Parsnip and Wood ship; Pufferfish does not count (fish have their own collection).
        assertThat(host.shipping().completedIds()).containsExactly("24", "388");
        assertThat(host.shipping().total()).isEqualTo(154);
        // Sprinkler is learned but never crafted; the Wedding Ring does not count.
        assertThat(host.crafting().crafted().completedIds()).containsExactly("Chest");
        assertThat(host.crafting().knownIds()).containsExactlyInAnyOrder("Chest", "Sprinkler");
        assertThat(host.monsterGoals()).filteredOn(g -> g.id().equals("Slimes")).singleElement()
                .returns(1000, MonsterGoalProgress::kills)
                .returns(true, MonsterGoalProgress::complete);
        assertThat(host.monsterGoals()).filteredOn(g -> g.id().equals("Bats")).singleElement()
                .returns(12, MonsterGoalProgress::kills)
                .returns(false, MonsterGoalProgress::complete);
        assertThat(progress.weather()).isEqualTo("rainy");
        assertThat(progress.timeOfDay()).as("unknown for save imports").isNull();
        assertThat(progress.itemsOwned()).as("chests are not read from saves").isNull();
    }
}
