package com.valleylog.progress;

import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Component;

import com.valleylog.catalog.Catalog;
import com.valleylog.catalog.CatalogEntry;
import com.valleylog.catalog.Fish;
import com.valleylog.catalog.GameCatalog;
import com.valleylog.catalog.Villager;
import com.valleylog.progress.SaveProgress.FarmerProgress;
import com.valleylog.progress.SaveProgress.Friendship;
import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.FarmerData;

/** Compares parsed save data against the game catalog. Ids unknown to the catalog are ignored. */
@Component
public class ProgressCalculator {

    static final int POINTS_PER_HEART = 250;

    private final GameCatalog catalog;

    public ProgressCalculator(GameCatalog catalog) {
        this.catalog = catalog;
    }

    public SaveProgress calculate(FarmSnapshot save) {
        return new SaveProgress(
                save.gameVersion(),
                save.farmName(),
                save.date(),
                collection(catalog.museum(), save.museumDonations()),
                save.farmers().stream().map(this::farmer).toList());
    }

    private FarmerProgress farmer(FarmerData data) {
        return new FarmerProgress(
                data.uniqueId(),
                data.name(),
                data.host(),
                data.money(),
                data.totalMoneyEarned(),
                fish(data.fishCaught()),
                friendships(data.friendshipPoints()));
    }

    private CollectionProgress fish(Map<String, Integer> caught) {
        List<Fish> collectible = catalog.fish().all().stream().filter(Fish::countsTowardCollection).toList();
        List<String> done = collectible.stream()
                .map(Fish::id)
                .filter(id -> caught.getOrDefault(id, 0) > 0)
                .toList();
        return CollectionProgress.of(done, collectible.size());
    }

    private List<Friendship> friendships(Map<String, Integer> points) {
        return catalog.villagers().all().stream().map(v -> friendship(v, points.getOrDefault(v.id(), 0))).toList();
    }

    private static Friendship friendship(Villager villager, int points) {
        int hearts = Math.min(points / POINTS_PER_HEART, 14);
        return new Friendship(villager.id(), villager.name(), points, hearts, villager.maxHearts());
    }

    private static <T extends CatalogEntry> CollectionProgress collection(Catalog<T> catalog, Set<String> doneIds) {
        List<String> done = catalog.all().stream().map(CatalogEntry::id).filter(doneIds::contains).toList();
        return CollectionProgress.of(done, catalog.size());
    }
}
