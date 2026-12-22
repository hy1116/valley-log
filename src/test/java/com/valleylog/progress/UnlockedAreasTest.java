package com.valleylog.progress;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.Test;

import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.BuildingsData;
import com.valleylog.farm.FarmSnapshot.CommunityCenterData;
import com.valleylog.farm.FarmSnapshot.FarmBuildingState;
import com.valleylog.farm.FarmSnapshot.FarmerData;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.farm.FarmSnapshot.GoldenWalnutData;

class UnlockedAreasTest {

    private static final GoldenWalnutData NO_WALNUTS = new GoldenWalnutData(0, 0, Map.of(), null);

    @Test
    void guessesFromTheCommunityCenterWhenTheModDoesNotSay() {
        assertThat(areas(center(false, false, false), NO_WALNUTS)).isEqualTo(new UnlockedAreas(false, false));
        assertThat(areas(center(true, false, false), NO_WALNUTS)).as("vault done").isEqualTo(new UnlockedAreas(true, false));
        assertThat(areas(center(true, false, false), null)).as("older mod, not restored yet").isEqualTo(new UnlockedAreas(true, false));
        assertThat(areas(center(true, true, false), null)).as("older mod, restored").isEqualTo(new UnlockedAreas(true, null));
        assertThat(areas(center(false, false, true), NO_WALNUTS)).as("Joja").isEqualTo(new UnlockedAreas(null, false));
        assertThat(areas(null, null)).as("oldest mods").isEqualTo(new UnlockedAreas(null, null));
    }

    @Test
    void havingBeenThereIsProof() {
        CommunityCenterData closed = center(false, false, false);
        var both = new UnlockedAreas(true, true);
        assertThat(areas(closed, new GoldenWalnutData(1, 0, Map.of(), null))).isEqualTo(both);
        assertThat(of(farm(closed, NO_WALNUTS, Map.of("838", 1), Map.of(), List.of(), null))).isEqualTo(both);
        assertThat(of(farm(closed, NO_WALNUTS, Map.of(), Map.of("Leo", 20), List.of(), null))).isEqualTo(both);
        assertThat(of(farm(closed, NO_WALNUTS, Map.of("164", 1), Map.of(), List.of(), null))).isEqualTo(new UnlockedAreas(true, false));
        assertThat(of(farm(closed, NO_WALNUTS, Map.of(), Map.of("Sandy", 20), List.of(), null))).isEqualTo(new UnlockedAreas(true, false));
        assertThat(of(farm(closed, NO_WALNUTS, Map.of(), Map.of(), List.of(new FarmBuildingState("Desert Obelisk", null, null)), null)))
                .isEqualTo(new UnlockedAreas(true, false));
        assertThat(of(farm(closed, NO_WALNUTS, Map.of(), Map.of(), List.of(new FarmBuildingState("Desert Obelisk", 2, null)), null)))
                .as("still being built").isEqualTo(new UnlockedAreas(false, false));
    }

    @Test
    void whatTheGameSaysComesBeforeTheGuess() {
        var boatFixed = new FarmSnapshot.UnlockedAreas(true, true);
        assertThat(of(farm(center(true, true, false), NO_WALNUTS, Map.of(), Map.of(), List.of(), boatFixed))).isEqualTo(new UnlockedAreas(true, true));
        var closed = new FarmSnapshot.UnlockedAreas(false, false);
        assertThat(of(farm(center(true, false, false), NO_WALNUTS, Map.of(), Map.of(), List.of(), closed)))
                .as("the bus is repaired overnight").isEqualTo(new UnlockedAreas(false, false));
    }

    private static UnlockedAreas areas(CommunityCenterData center, GoldenWalnutData walnuts) {
        return of(farm(center, walnuts, Map.of(), Map.of(), List.of(), null));
    }

    private static UnlockedAreas of(FarmSnapshot save) {
        return UnlockedAreas.of(save, save.communityCenter() == null ? null : CommunityCenterProgress.of(save.communityCenter()));
    }

    private static CommunityCenterData center(boolean vault, boolean pantry, boolean joja) {
        return new CommunityCenterData(
                Map.of("Vault/23", "2,500g/O 220 3/-1 2500 2500/4///2,500g", "Pantry/0", "Spring Crops/O 465 20/24 1 0/0///Spring Crops"),
                Map.of("23", List.of(vault), "0", List.of(pantry)), null, joja);
    }

    private static FarmSnapshot farm(CommunityCenterData center, GoldenWalnutData walnuts, Map<String, Integer> fish,
                                     Map<String, Integer> friends, List<FarmBuildingState> buildings, FarmSnapshot.UnlockedAreas areas) {
        var farmer = new FarmerData(1, "Hana", true, 0, 0, fish, friends, null, null, null, null, null, null, null, null, null, null, null, null, null, null);
        return new FarmSnapshot(null, null, null, new GameDate(1, "spring", 1), List.of(farmer), Set.of(), null, null, null, center,
                null, null, null, walnuts, null, new BuildingsData(0, null, buildings, false, false), areas, null, null, null, null, null, null, null, null, null, null);
    }
}
