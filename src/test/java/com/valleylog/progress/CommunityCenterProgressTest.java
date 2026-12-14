package com.valleylog.progress;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.valleylog.farm.FarmSnapshot.CommunityCenterData;
import com.valleylog.progress.CommunityCenterProgress.Bundle;
import com.valleylog.progress.CommunityCenterProgress.Room;

class CommunityCenterProgressTest {

    /** Definitions as a Stardew Valley Expanded save stores them (modded items, mixed display names). */
    private static Map<String, String> bundleData() {
        Map<String, String> data = new LinkedHashMap<>();
        data.put("Vault/23", "2,500g/O 220 3/-1 2500 2500/4///2,500골드");
        data.put("Pantry/3", "Quality Crops/BO 15 1/24 5 2 254 5 2 276 5 2 270 5 2 FlashShifter.StardewValleyExpandedCP_Cucumber 5 2/6/5//Quality Crops");
        data.put("Pantry/0", "Spring Crops/O 465 20/24 1 0 188 1 0 190 1 0 192 1 0 FlashShifter.StardewValleyExpandedCP_Cucumber 1 0/0///Spring Crops");
        data.put("Abandoned Joja Mart/36", "The Missing//348 1 1 807 1 0/1/6//The Missing");
        return data;
    }

    @Test
    void groupsBundlesByRoomInGameOrderAndCountsDonations() {
        var progress = CommunityCenterProgress.of(new CommunityCenterData(
                bundleData(),
                Map.of("0", List.of(true, true, true, true, true),
                        "3", List.of(true, false, true, true, true),
                        "23", List.of(false)),
                Map.of("FlashShifter.StardewValleyExpandedCP_Cucumber", "오이"),
                false));

        assertThat(progress.rooms()).extracting(Room::id).containsExactly("Pantry", "Vault", "Abandoned Joja Mart");
        Room pantry = progress.rooms().getFirst();
        assertThat(pantry.bundles()).extracting(Bundle::index).containsExactly(0, 3);

        Bundle spring = pantry.bundles().getFirst();
        assertThat(spring.complete()).isTrue();
        assertThat(spring.reward()).isEqualTo(new CommunityCenterProgress.Reward("O", "465", 20));
        assertThat(spring.items().get(4).name()).isEqualTo("오이");

        Bundle quality = pantry.bundles().get(1);
        assertThat(quality.required()).as("needs 5 of the 5 offered").isEqualTo(5);
        assertThat(quality.donated()).isEqualTo(4);
        assertThat(quality.complete()).isFalse();
        assertThat(quality.items().getFirst().quality()).isEqualTo(2);

        Bundle vault = progress.rooms().get(1).bundles().getFirst();
        assertThat(vault.items().getFirst().id()).isEqualTo("-1");
        assertThat(vault.items().getFirst().count()).isEqualTo(2500);
        assertThat(vault.displayName()).isEqualTo("2,500골드");

        assertThat(progress.total()).as("the bonus room is not counted").isEqualTo(3);
        assertThat(progress.completed()).isEqualTo(1);
    }

    @Test
    void bundleNeedingFewerItemsThanOfferedCompletesEarly() {
        var progress = CommunityCenterProgress.of(new CommunityCenterData(
                Map.of("Pantry/5", "Artisan/BO 12 1/432 1 0 428 1 0 426 1 0 424 1 0/1/2//Artisan"),
                Map.of("5", List.of(false, true, false, true)),
                null,
                true));

        Bundle artisan = progress.rooms().getFirst().bundles().getFirst();
        assertThat(artisan.required()).isEqualTo(2);
        assertThat(artisan.complete()).isTrue();
        assertThat(progress.joja()).isTrue();
    }

    @Test
    void bundleWithoutProgressIsNotDonated() {
        var progress = CommunityCenterProgress.of(new CommunityCenterData(bundleData(), Map.of(), null, false));
        assertThat(progress.completed()).isZero();
        assertThat(progress.rooms().getFirst().bundles().getFirst().items()).noneMatch(i -> i.donated());
    }
}
