package com.valleylog.progress;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.valleylog.farm.FarmSnapshot.CommunityCenterData;

/**
 * Community center bundles with what has been donated, grouped by room in the game's order.
 *
 * @param completed bundles completed, not counting the bonus "Abandoned Joja Mart" room
 * @param total     bundles, not counting the bonus room
 * @param joja      the player took the Joja route; bundles no longer matter
 */
public record CommunityCenterProgress(boolean joja, int completed, int total, List<Room> rooms) {

    /** The Missing Bundle's room, opened after the community center is restored; not part of the restoration. */
    public static final String BONUS_ROOM = "Abandoned Joja Mart";

    private static final List<String> ROOM_ORDER = List.of(
            "Pantry", "Crafts Room", "Fish Tank", "Boiler Room", "Bulletin Board", "Vault", BONUS_ROOM);

    /** @param id the room's name in the save, e.g. "Crafts Room" */
    public record Room(String id, int completed, int total, List<Bundle> bundles) {}

    /**
     * @param name        the bundle's internal (English) name, e.g. "Spring Crops"
     * @param displayName the name the save gives it; translated for some bundles, English for others
     * @param required    items needed to complete it (can be fewer than offered)
     * @param donated     items donated so far
     */
    public record Bundle(int index, String name, String displayName, int color, int required, int donated,
                         boolean complete, Reward reward, List<BundleItem> items) {}

    /**
     * @param id      unqualified item id, or "-1" for gold (then {@code count} is the amount)
     * @param quality 0 any, 1 silver, 2 gold, 4 iridium
     * @param name    display name from the game, when the mod sent one
     */
    public record BundleItem(String id, int count, int quality, boolean donated, String name) {}

    /** @param type item type code: "O" object, "BO" big craftable, "R" ring, … */
    public record Reward(String type, String id, int count) {}

    public static CommunityCenterProgress of(CommunityCenterData data) {
        Map<String, String> names = data.itemNames() == null ? Map.of() : data.itemNames();
        Map<String, List<Bundle>> byRoom = new LinkedHashMap<>();
        data.bundleData().forEach((key, definition) -> {
            int slash = key.lastIndexOf('/');
            if (slash <= 0) {
                return;
            }
            String room = key.substring(0, slash);
            Integer index = parseIndex(key.substring(slash + 1));
            if (index == null) {
                return;
            }
            List<Boolean> slots = data.bundleProgress().getOrDefault(String.valueOf(index), List.of());
            byRoom.computeIfAbsent(room, r -> new ArrayList<>()).add(bundle(index, definition, slots, names));
        });

        List<Room> rooms = new ArrayList<>();
        byRoom.forEach((id, bundles) -> {
            bundles.sort(Comparator.comparingInt(Bundle::index));
            int done = (int) bundles.stream().filter(Bundle::complete).count();
            rooms.add(new Room(id, done, bundles.size(), List.copyOf(bundles)));
        });
        rooms.sort(Comparator.comparingInt(r -> {
            int order = ROOM_ORDER.indexOf(r.id());
            return order < 0 ? ROOM_ORDER.size() : order;
        }));

        List<Room> main = rooms.stream().filter(r -> !r.id().equals(BONUS_ROOM)).toList();
        return new CommunityCenterProgress(
                data.joja(),
                main.stream().mapToInt(Room::completed).sum(),
                main.stream().mapToInt(Room::total).sum(),
                List.copyOf(rooms));
    }

    /** "name/reward/id count quality .../color/required/sprite/display name"; missing trailing fields are allowed. */
    private static Bundle bundle(int index, String definition, List<Boolean> slots, Map<String, String> names) {
        String[] fields = definition.split("/", -1);
        String name = field(fields, 0);

        List<BundleItem> items = new ArrayList<>();
        String[] parts = field(fields, 2).trim().split("\\s+");
        for (int i = 0; i + 2 < parts.length; i += 3) {
            String id = unqualify(parts[i]);
            boolean donated = items.size() < slots.size() && Boolean.TRUE.equals(slots.get(items.size()));
            items.add(new BundleItem(id, parseInt(parts[i + 1], 1), parseInt(parts[i + 2], 0), donated, names.get(id)));
        }

        int required = parseInt(field(fields, 4), 0);
        if (required <= 0 || required > items.size()) {
            required = items.size();
        }
        int donated = (int) items.stream().filter(BundleItem::donated).count();
        String displayName = field(fields, 6);
        return new Bundle(index, name, displayName.isBlank() ? name : displayName, parseInt(field(fields, 3), 0),
                required, donated, !items.isEmpty() && donated >= required, reward(field(fields, 1)), List.copyOf(items));
    }

    private static Reward reward(String raw) {
        String[] parts = raw.trim().split("\\s+");
        if (parts.length < 2) {
            return null;
        }
        return new Reward(parts[0], unqualify(parts[1]), parts.length > 2 ? parseInt(parts[2], 1) : 1);
    }

    private static String field(String[] fields, int i) {
        return i < fields.length ? fields[i] : "";
    }

    /** "(O)24" → "24"; ids of other types keep their prefix. */
    private static String unqualify(String id) {
        return id.startsWith("(O)") ? id.substring(3) : id;
    }

    private static Integer parseIndex(String value) {
        try {
            return Integer.parseInt(value.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static int parseInt(String value, int fallback) {
        try {
            return Integer.parseInt(value.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
