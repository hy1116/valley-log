package com.valleylog.progress;

import java.util.Set;
import java.util.stream.Stream;

import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.FarmerData;

/**
 * 칼리코 사막과 진저섬에 갈 수 있는지. 모든 농부가 함께 쓴다. 모르면 null.
 *
 * <p>세이브 파일과 새 모드는 게임의 기록을 그대로 알려 준다. 1.5.0까지의 모드는 보내지 않으므로, 그곳에 다녀온
 * 흔적과 마을회관 진행으로 추정한다.
 */
public record UnlockedAreas(Boolean desert, Boolean island) {

    /** 도루묵, 전갈 잉어. 사막에서만 잡힌다. */
    private static final Set<String> DESERT_FISH = Set.of("164", "165");
    /** 가오리, 쏠배감펭, 블루 디스커스. 진저섬에서만 잡힌다. */
    private static final Set<String> ISLAND_FISH = Set.of("836", "837", "838");
    private static final String VAULT = "Vault";

    static UnlockedAreas of(FarmSnapshot save, CommunityCenterProgress center) {
        FarmSnapshot.UnlockedAreas known = save.unlockedAreas();
        Boolean island = visitedIsland(save) ? Boolean.TRUE : known != null ? (Boolean) known.island() : guessIsland(save, center);
        // 윌리의 배는 버스를 포함해 마을회관이나 조자 개발 사업을 모두 마친 뒤에 고칠 수 있다.
        Boolean desert = visited(save, DESERT_FISH, "Sandy", "Desert Obelisk") || Boolean.TRUE.equals(island) ? Boolean.TRUE
                : known != null ? (Boolean) known.desert() : guessDesert(center);
        return new UnlockedAreas(desert, island);
    }

    private static boolean visitedIsland(FarmSnapshot save) {
        return visited(save, ISLAND_FISH, "Leo", "Island Obelisk")
                || save.goldenWalnuts() != null && save.goldenWalnuts().found() > 0
                || save.crops() != null && save.crops().stream().anyMatch(c -> c.location().equals("IslandWest"));
    }

    /** 그곳의 물고기를 잡았거나, 주민과 친해졌거나, 그곳으로 가는 오벨리스크가 서 있는지. */
    private static boolean visited(FarmSnapshot save, Set<String> fish, String villager, String obelisk) {
        Stream<FarmerData> farmers = save.farmers().stream();
        return farmers.anyMatch(f -> positive(f.friendshipPoints().get(villager))
                        || fish.stream().anyMatch(id -> positive(f.fishCaught().get(id))))
                || save.buildings() != null && save.buildings().farm().stream()
                        .anyMatch(b -> b.type().equals(obelisk) && b.constructionDaysLeft() == null);
    }

    private static boolean positive(Integer count) {
        return count != null && count > 0;
    }

    /** 금고 꾸러미를 모두 채우면 버스가 고쳐진다. 조자 루트는 꾸러미로 알 수 없다. */
    private static Boolean guessDesert(CommunityCenterProgress center) {
        if (center == null) {
            return null;
        }
        return center.rooms().stream().filter(room -> room.id().equals(VAULT)).findFirst()
                .map(vault -> vault.completed() >= vault.total() ? Boolean.TRUE : center.joja() ? null : Boolean.FALSE)
                .orElse(null);
    }

    /** 호두를 보내는 모드인데 하나도 없으면 아직 가지 않은 것이고, 마을회관을 다 복구하지 않았으면 갈 수 없다. */
    private static Boolean guessIsland(FarmSnapshot save, CommunityCenterProgress center) {
        boolean restoring = center != null && !center.joja() && center.completed() < center.total();
        return save.goldenWalnuts() != null || restoring ? Boolean.FALSE : null;
    }
}
