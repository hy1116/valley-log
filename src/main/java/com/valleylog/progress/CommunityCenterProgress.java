package com.valleylog.progress;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.valleylog.farm.FarmSnapshot.CommunityCenterData;

/**
 * 마을회관 꾸러미와 기부한 것을 게임 순서대로 방별로 묶은 것.
 *
 * @param completed 완료한 꾸러미 수. 추가 방인 "Abandoned Joja Mart"는 세지 않는다
 * @param total     추가 방을 뺀 꾸러미 수
 * @param joja      플레이어가 조자 루트를 골라서 꾸러미가 더는 의미 없다
 */
public record CommunityCenterProgress(boolean joja, int completed, int total, List<Room> rooms) {

    /** 마을회관을 복구한 뒤 열리는 사라진 꾸러미의 방. 복구에는 들어가지 않는다. */
    public static final String BONUS_ROOM = "Abandoned Joja Mart";

    private static final List<String> ROOM_ORDER = List.of(
            "Pantry", "Crafts Room", "Fish Tank", "Boiler Room", "Bulletin Board", "Vault", BONUS_ROOM);

    /** @param id 세이브에 쓰인 방 이름. 예: "Crafts Room" */
    public record Room(String id, int completed, int total, List<Bundle> bundles) {}

    /**
     * @param name        꾸러미의 내부(영어) 이름. 예: "Spring Crops"
     * @param displayName 세이브에 적힌 이름. 번역된 꾸러미도 있고 영어인 꾸러미도 있다
     * @param required    완료하는 데 필요한 아이템 수(고를 수 있는 것보다 적을 수 있다)
     * @param donated     지금까지 기부한 아이템 수
     */
    public record Bundle(int index, String name, String displayName, int color, int required, int donated,
                         boolean complete, Reward reward, List<BundleItem> items) {}

    /**
     * @param id      접두사 없는 아이템 id. 골드면 "-1"이고 이때 {@code count}가 금액이다
     * @param quality 0 아무거나, 1 은, 2 금, 4 이리듐
     * @param name    모드가 보냈을 때만 있는, 게임 속 표시 이름
     */
    public record BundleItem(String id, int count, int quality, boolean donated, String name) {}

    /** @param type 아이템 종류 코드: "O" 아이템, "BO" 큰 제작품, "R" 반지 … */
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

    /** "name/reward/id count quality .../color/required/sprite/display name". 뒤쪽 필드는 없어도 된다. */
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

    /** "(O)24" → "24". 다른 종류의 id는 접두사를 그대로 둔다. */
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
