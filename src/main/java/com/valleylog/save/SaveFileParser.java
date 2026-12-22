package com.valleylog.save;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.IntFunction;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import javax.xml.stream.XMLInputFactory;
import javax.xml.stream.XMLStreamConstants;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamReader;

import org.springframework.stereotype.Component;

import com.valleylog.catalog.GameCatalog;
import com.valleylog.catalog.Power;
import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.BuildingsData;
import com.valleylog.farm.FarmSnapshot.CommunityCenterData;
import com.valleylog.farm.FarmSnapshot.FarmBuildingState;
import com.valleylog.farm.FarmSnapshot.FarmerData;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.farm.FarmSnapshot.GiantCropGroup;
import com.valleylog.farm.FarmSnapshot.GoldenWalnutData;
import com.valleylog.farm.FarmSnapshot.PlantedCrop;
import com.valleylog.farm.FarmSnapshot.PlantedFruitTree;
import com.valleylog.farm.FarmSnapshot.Skill;
import com.valleylog.farm.FarmSnapshot.Skills;
import com.valleylog.farm.FarmSnapshot.ToolUpgrade;
import com.valleylog.farm.FarmSnapshot.ToolsData;
import com.valleylog.farm.FarmSnapshot.UnlockedAreas;

/**
 * 스타듀밸리 메인 세이브 파일({@code <SaveGame>} XML)을 스트림으로 읽으면서 진행도 추적에 필요한
 * 부분만 뽑는다. 1.5와 1.6 세이브 구조를 지원한다.
 */
@Component
public class SaveFileParser {

    private static final String QUALIFIED_OBJECT_PREFIX = "(O)";

    private final XMLInputFactory factory;
    private final GameCatalog catalog;

    public SaveFileParser(GameCatalog catalog) {
        this.catalog = catalog;
        factory = XMLInputFactory.newFactory();
        // 업로드된 파일은 믿을 수 없다. DTD나 외부 엔터티를 절대 해석하지 않는다(XXE).
        factory.setProperty(XMLInputFactory.SUPPORT_DTD, false);
        factory.setProperty(XMLInputFactory.IS_SUPPORTING_EXTERNAL_ENTITIES, false);
    }

    public FarmSnapshot parse(InputStream in) {
        try {
            XMLStreamReader reader = factory.createXMLStreamReader(in);
            try {
                return parse(reader);
            } finally {
                reader.close();
            }
        } catch (XMLStreamException e) {
            throw new SaveParseException("Not a valid save file: " + e.getMessage(), e);
        }
    }

    private FarmSnapshot parse(XMLStreamReader reader) throws XMLStreamException {
        XmlNode player = null;
        List<XmlNode> farmhands = new ArrayList<>();
        Set<String> museum = new LinkedHashSet<>();
        Map<String, String> rootFields = new LinkedHashMap<>();
        XmlNode bundleData = null;
        XmlNode bundleProgress = null;
        XmlNode limitedNutDrops = null;
        XmlNode collectedNuts = null;
        // 지금 읽는 장소(SaveGame/locations/GameLocation)와 그곳의 갈아 놓은 땅.
        String locationName = null;
        XmlNode terrainFeatures = null;
        XmlNode resourceClumps = null;
        List<PlantedCrop> cropTiles = new ArrayList<>();
        List<PlantedFruitTree> fruitTrees = new ArrayList<>();
        List<GiantCropGroup> giantCrops = new ArrayList<>();
        // 지금 읽는 장소의 건물(농장 것만 남긴다): 안쪽이 아니라 단순한 필드만.
        List<Map<String, String>> locationBuildings = new ArrayList<>();
        List<FarmBuildingState> farmBuildings = new ArrayList<>();

        // 장소에 놓인 물건과 상자 속 아이템 중 희귀한 허수아비. <name> 바로 뒤에 <parentSheetIndex>(id와 같다)가 온다.
        Set<String> rarecrows = new LinkedHashSet<>();
        boolean atRarecrow = false;

        List<String> path = new ArrayList<>();
        while (reader.hasNext()) {
            int event = reader.next();
            if (event == XMLStreamConstants.END_ELEMENT) {
                String ended = path.removeLast();
                if (path.size() == 2 && ended.equals("GameLocation")) {
                    if (terrainFeatures != null && CROP_LOCATIONS.contains(locationName)) {
                        cropTiles.addAll(readCropTiles(locationName, terrainFeatures));
                        fruitTrees.addAll(readFruitTrees(locationName, terrainFeatures));
                    }
                    if (resourceClumps != null && CROP_LOCATIONS.contains(locationName)) {
                        giantCrops.addAll(readGiantCrops(locationName, resourceClumps));
                    }
                    if ("Farm".equals(locationName)) {
                        locationBuildings.stream().map(SaveFileParser::building).flatMap(Optional::stream).forEach(farmBuildings::add);
                    }
                    locationName = null;
                    terrainFeatures = null;
                    resourceClumps = null;
                    locationBuildings = new ArrayList<>();
                }
                continue;
            }
            if (event != XMLStreamConstants.START_ELEMENT) {
                continue;
            }
            String name = reader.getLocalName();
            int depth = path.size() + 1; // 이 요소의 깊이. 루트가 1

            if (depth == 1 && !name.equals("SaveGame")) {
                throw new SaveParseException("Not a main save file: root element is <" + name + ">, expected <SaveGame>");
            }
            if (depth == 2 && name.equals("player")) {
                player = readSubtree(reader);
            } else if (depth == 3 && name.equals("Farmer") && path.getLast().equals("farmhands")) {
                farmhands.add(readSubtree(reader)); // 1.6: SaveGame/farmhands/Farmer
            } else if (name.equals("farmhand") && path.contains("locations")) {
                farmhands.add(readSubtree(reader)); // 1.5: 오두막 안에 있는 일꾼
            } else if (name.equals("museumPieces")) {
                readMuseumPieces(readSubtree(reader), museum);
            } else if (depth == 2 && name.equals("bundleData")) {
                bundleData = readSubtree(reader); // 1.6: 세이브의 꾸러미(섞였거나 모드로 바뀌었을 수 있다)
            } else if (name.equals("bundles") && path.contains("locations")) {
                bundleProgress = readSubtree(reader); // CommunityCenter 장소 안
            } else if (depth == 5 && name.equals("Building") && path.size() == 4 && path.get(3).equals("buildings")
                    && inLocation(path.subList(0, 3))) {
                locationBuildings.add(new LinkedHashMap<>());
                path.add(name);
            } else if (depth == 6 && BUILDING_FIELDS.contains(name) && path.getLast().equals("Building") && path.get(3).equals("buildings")
                    && inLocation(path.subList(0, 3))) {
                locationBuildings.getLast().put(name, reader.getElementText());
            } else if (depth == 4 && inLocation(path) && name.equals("name")) {
                locationName = reader.getElementText();
            } else if (depth == 4 && inLocation(path) && name.equals("terrainFeatures")) {
                terrainFeatures = readSubtree(reader);
            } else if (depth == 4 && inLocation(path) && name.equals("resourceClumps")) {
                resourceClumps = readSubtree(reader);
            } else if (depth == 2 && name.equals("limitedNutDrops")) {
                limitedNutDrops = readSubtree(reader);
            } else if (depth == 2 && name.equals("collectedNutTracker")) {
                collectedNuts = readSubtree(reader);
            } else if (depth == 2 && ROOT_FIELDS.contains(name)) {
                rootFields.put(name, reader.getElementText());
            } else if (name.equals("name") && path.contains("objects")) {
                atRarecrow = "Rarecrow".equals(reader.getElementText());
            } else if (atRarecrow && name.equals("parentSheetIndex")) {
                rarecrows.add(reader.getElementText().strip());
                atRarecrow = false;
            } else {
                path.add(name);
            }
        }

        if (player == null) {
            throw new SaveParseException("Save file has no <player> element");
        }

        Set<String> hostFlags = flags(player);
        List<FarmerData> farmers = new ArrayList<>();
        farmers.add(toFarmer(player, true, hostFlags));
        farmhands.stream()
                .filter(f -> f.childText("name").isPresent()) // 주인 없는 오두막에는 이름 없는 일꾼이 있다
                .map(f -> toFarmer(f, false, hostFlags))
                .forEach(farmers::add);

        var date = new GameDate(
                parseInt(rootFields.get("year")),
                rootFields.getOrDefault("currentSeason", "spring"),
                parseInt(rootFields.get("dayOfMonth")));
        String farmName = player.childText("farmName").orElse("");
        return new FarmSnapshot(null, rootFields.get("gameVersion"), farmName, date, List.copyOf(farmers), Set.copyOf(museum),
                null, null, null, communityCenter(bundleData, bundleProgress, player), weather(rootFields), null, null,
                goldenWalnuts(rootFields, limitedNutDrops, collectedNuts), groupCrops(cropTiles), buildings(player, farmBuildings), unlockedAreas(player),
                groupFruitTrees(fruitTrees), groupGiantCrops(giantCrops), null, null,
                rootFields.containsKey("lostBooksFound") ? parseInt(rootFields.get("lostBooksFound")) : null, null, null, null, null,
                rarecrows(rarecrows, Stream.concat(Stream.of(player), farmhands.stream()).toList()));
    }

    private static final Set<String> BUILDING_FIELDS = Set.of("buildingType", "daysOfConstructionLeft", "daysUntilUpgrade");

    private static Optional<FarmBuildingState> building(Map<String, String> fields) {
        String type = fields.get("buildingType");
        if (type == null || type.isBlank()) {
            return Optional.empty();
        }
        int construction = parseInt(fields.get("daysOfConstructionLeft"));
        int upgrade = parseInt(fields.get("daysUntilUpgrade"));
        return Optional.of(new FarmBuildingState(type.strip(), construction > 0 ? construction : null, upgrade > 0 ? upgrade : null));
    }

    /** 호스트의 농가와 마을 업그레이드의 메일 플래그, 그리고 읽은 그대로의 농장 건물. */
    private static BuildingsData buildings(XmlNode player, List<FarmBuildingState> farm) {
        Set<String> mail = mail(player);
        int houseDays = player.childText("daysUntilHouseUpgrade").map(SaveFileParser::parseInt).orElse(-1);
        List<FarmBuildingState> sorted = farm.stream()
                .sorted(Comparator.comparing(FarmBuildingState::type)).toList();
        return new BuildingsData(
                player.childText("houseUpgradeLevel").map(SaveFileParser::parseInt).orElse(0),
                houseDays > 0 ? houseDays : null,
                sorted,
                mail.contains("pamHouseUpgrade"),
                mail.contains("communityUpgradeShortcuts"));
    }

    /** 버스는 꾸러미(ccVault)나 조자(jojaVault)로 고친다. 모드(SnapshotBuilder.ReadUnlockedAreas)와 같은 플래그를 본다. */
    private static UnlockedAreas unlockedAreas(XmlNode player) {
        Set<String> mail = mail(player);
        return new UnlockedAreas(mail.contains("ccVault") || mail.contains("jojaVault"), mail.contains("willyBoatFixed"));
    }

    private static Set<String> mail(XmlNode player) {
        return player.child("mailReceived").stream()
                .flatMap(m -> m.children("string").stream()).map(XmlNode::text).collect(Collectors.toSet());
    }

    /** 갈아 놓은 땅이 밭인 장소: 농장, 온실, 진저섬 농장. */
    private static final Set<String> CROP_LOCATIONS = Set.of("Farm", "Greenhouse", "IslandWest");

    private static boolean inLocation(List<String> path) {
        return path.size() == 3 && path.get(1).equals("locations") && path.get(2).equals("GameLocation");
    }

    /**
     * {@code <terrainFeatures><item><key><Vector2>..</key><value><TerrainFeature xsi:type="HoeDirt"><state>1</state>
     * <fertilizer>(O)368</fertilizer><crop><phaseDays><int>1</int>..</phaseDays><currentPhase>..}: 칸마다 항목 하나.
     */
    private static List<PlantedCrop> readCropTiles(String location, XmlNode terrainFeatures) {
        List<PlantedCrop> tiles = new ArrayList<>();
        for (XmlNode item : terrainFeatures.children("item")) {
            Optional<XmlNode> dirt = item.child("value").flatMap(XmlNode::firstChild)
                    .filter(f -> "HoeDirt".equals(f.attributes().get("type")));
            Optional<XmlNode> crop = dirt.flatMap(d -> d.child("crop"));
            if (crop.isEmpty() || crop.get().childText("forageCrop").filter("true"::equals).isPresent()) {
                continue;
            }
            Optional<String> seedId = crop.get().childText("netSeedIndex").map(SaveFileParser::unqualify);
            if (seedId.isEmpty()) {
                continue;
            }
            boolean dead = crop.get().childText("dead").filter("true"::equals).isPresent();
            List<Integer> phaseDays = crop.get().child("phaseDays")
                    .map(p -> p.children("int").stream().map(XmlNode::text).map(SaveFileParser::parseInt).toList())
                    .orElse(List.of());
            tiles.add(new PlantedCrop(
                    location,
                    seedId.get(),
                    crop.get().childText("indexOfHarvest").map(SaveFileParser::unqualify).orElse(null),
                    null,
                    null,
                    1,
                    daysToHarvest(phaseDays,
                            crop.get().childText("currentPhase").map(SaveFileParser::parseInt).orElse(0),
                            crop.get().childText("dayOfCurrentPhase").map(SaveFileParser::parseInt).orElse(0),
                            crop.get().childText("fullyGrown").filter("true"::equals).isPresent(),
                            dead),
                    null,
                    // 1.5 세이브는 없으면 0으로 쓴다.
                    dirt.get().childText("fertilizer").filter(f -> !f.equals("0")).map(f -> Arrays.stream(f.split("\\|")).map(SaveFileParser::unqualify)
                            .collect(Collectors.joining("|"))).orElse(null),
                    dirt.get().childText("state").filter("1"::equals).isPresent(),
                    dead));
        }
        return tiles;
    }

    /**
     * 매일 물을 줄 때 수확까지 남은 일수. 모드(CropTiles.DaysToHarvest)와 같은 방식으로 센다. 마지막 단계가
     * 다 자란 상태이고, 다시 열리는 작물은 다 자란 뒤 그 단계의 날을 0까지 줄인다.
     */
    static Integer daysToHarvest(List<Integer> phaseDays, int currentPhase, int dayOfCurrentPhase, boolean fullyGrown, boolean dead) {
        if (dead) {
            return null;
        }
        int last = phaseDays.size() - 1;
        if (currentPhase >= last) {
            return fullyGrown ? Math.max(0, dayOfCurrentPhase) : 0;
        }
        int days = Math.max(0, phaseDays.get(currentPhase) - dayOfCurrentPhase);
        for (int i = currentPhase + 1; i < last; i++) {
            days += phaseDays.get(i);
        }
        return days;
    }

    /** 모드처럼 같은 칸을 센다. 세이브에 작물이 있는 밭이 없으면 null. */
    private static List<PlantedCrop> groupCrops(List<PlantedCrop> tiles) {
        if (tiles.isEmpty()) {
            return null;
        }
        Map<PlantedCrop, Integer> counts = new LinkedHashMap<>();
        for (PlantedCrop tile : tiles) {
            counts.merge(withTiles(tile, 0), tile.tiles(), Integer::sum);
        }
        return counts.entrySet().stream()
                .map(e -> withTiles(e.getKey(), e.getValue()))
                .sorted(Comparator.comparing(PlantedCrop::location)
                        .thenComparing(c -> c.daysToHarvest() == null ? Integer.MAX_VALUE : c.daysToHarvest())
                        .thenComparing(PlantedCrop::seedId))
                .toList();
    }

    private static PlantedCrop withTiles(PlantedCrop c, int tiles) {
        return new PlantedCrop(c.location(), c.seedId(), c.harvestId(), c.name(), c.price(), tiles, c.daysToHarvest(),
                c.regrowDays(), c.fertilizer(), c.watered(), c.dead());
    }

    /** 기본 게임의 과일나무: 묘목 id(Data/FruitTrees의 키) → 열매 id. 1.6 세이브에는 열매 id가, 1.5 세이브에는 묘목 id가 없다. */
    private static final Map<String, String> FRUIT_OF_TREE = Map.of(
            "628", "638", "629", "634", "630", "635", "631", "636", "632", "637", "633", "613", "69", "91", "835", "834");
    private static final Map<String, String> TREE_OF_FRUIT = FRUIT_OF_TREE.entrySet().stream()
            .collect(Collectors.toMap(Map.Entry::getValue, Map.Entry::getKey));

    /**
     * {@code <TerrainFeature xsi:type="FruitTree"><treeId>628</treeId><daysUntilMature>-30</daysUntilMature>
     * <fruit xsi:type="Object"><itemId>638</itemId>..</fruit><fruit ..>}: 달린 열매마다 {@code <fruit>}가 하나다.
     * 1.5 세이브는 {@code <indexOfFruit>}와 {@code <fruitsOnTree>}를 쓴다.
     */
    private static List<PlantedFruitTree> readFruitTrees(String location, XmlNode terrainFeatures) {
        List<PlantedFruitTree> trees = new ArrayList<>();
        for (XmlNode item : terrainFeatures.children("item")) {
            Optional<XmlNode> tree = item.child("value").flatMap(XmlNode::firstChild)
                    .filter(f -> "FruitTree".equals(f.attributes().get("type")));
            if (tree.isEmpty() || tree.get().childText("stump").filter("true"::equals).isPresent()) {
                continue;
            }
            XmlNode t = tree.get();
            String savedTreeId = t.childText("treeId").map(SaveFileParser::unqualify).orElse(null);
            List<XmlNode> fruit = t.children("fruit");
            // 모드 나무는 표에 없으니 달린 열매에서 읽는다.
            String fruitId = t.childText("indexOfFruit").map(SaveFileParser::unqualify)
                    .or(() -> Optional.ofNullable(savedTreeId == null ? null : FRUIT_OF_TREE.get(savedTreeId)))
                    .or(() -> fruit.stream().flatMap(f -> f.childText("itemId").stream()).findFirst().map(SaveFileParser::unqualify))
                    .orElse(null);
            String treeId = savedTreeId != null || fruitId == null ? savedTreeId : TREE_OF_FRUIT.get(fruitId);
            if (treeId == null && fruitId == null) {
                continue;
            }
            int daysUntilMature = t.childText("daysUntilMature").map(SaveFileParser::parseInt).orElse(0);
            int fruits = !fruit.isEmpty() ? fruit.size() : t.childText("fruitsOnTree").map(SaveFileParser::parseInt).orElse(0);
            boolean struck = t.childText("struckByLightningCountdown").map(SaveFileParser::parseInt).orElse(0) > 0;
            trees.add(new PlantedFruitTree(location, treeId, fruitId, null, null, 1, Math.max(0, daysUntilMature),
                    Math.clamp(fruits, 0, 100), fruitQuality(daysUntilMature, struck)));
        }
        return trees;
    }

    /** 모드(CropTiles.FruitQuality)와 같다: 다 자란 뒤 112일마다 한 단계, 벼락을 맞았으면 일반. */
    static int fruitQuality(int daysUntilMature, boolean struckByLightning) {
        if (struckByLightning) {
            return 0;
        }
        if (daysUntilMature <= -336) {
            return 3;
        }
        if (daysUntilMature <= -224) {
            return 2;
        }
        return daysUntilMature <= -112 ? 1 : 0;
    }

    private static List<PlantedFruitTree> groupFruitTrees(List<PlantedFruitTree> trees) {
        if (trees.isEmpty()) {
            return null;
        }
        Map<PlantedFruitTree, Integer> counts = new LinkedHashMap<>();
        for (PlantedFruitTree tree : trees) {
            counts.merge(withTrees(tree, 1), tree.trees(), Integer::sum);
        }
        return counts.entrySet().stream()
                .map(e -> withTrees(e.getKey(), e.getValue()))
                .sorted(Comparator.comparing(PlantedFruitTree::location)
                        .thenComparing(t -> t.treeId() == null ? "" : t.treeId())
                        .thenComparing(PlantedFruitTree::daysToMature)
                        .thenComparing(PlantedFruitTree::quality, Comparator.reverseOrder())
                        .thenComparing(PlantedFruitTree::fruits, Comparator.reverseOrder()))
                .toList();
    }

    private static PlantedFruitTree withTrees(PlantedFruitTree t, int trees) {
        return new PlantedFruitTree(t.location(), t.treeId(), t.fruitId(), t.name(), t.price(), trees, t.daysToMature(), t.fruits(), t.quality());
    }

    /** 기본 게임의 거대 작물: 1.6의 id(Data/GiantCrops의 키) → 수확물 id. 1.5 세이브는 번호(which)만 쓴다. */
    private static final Map<String, String> GIANT_CROP_HARVESTS = Map.of(
            "Cauliflower", "190", "Melon", "254", "Pumpkin", "276", "Powdermelon", "Powdermelon");
    private static final List<String> GIANT_CROPS_1_5 = List.of("Cauliflower", "Melon", "Pumpkin");

    /** {@code <resourceClumps><ResourceClump xsi:type="GiantCrop"><id>Cauliflower</id>..}. 바위와 그루터기도 여기에 있다. */
    private static List<GiantCropGroup> readGiantCrops(String location, XmlNode resourceClumps) {
        List<GiantCropGroup> crops = new ArrayList<>();
        for (XmlNode clump : resourceClumps.children()) {
            if (!"GiantCrop".equals(clump.attributes().get("type"))) {
                continue;
            }
            Optional<String> id = clump.childText("id").or(() -> clump.childText("Id")).filter(v -> !v.isBlank());
            if (id.isEmpty()) {
                int which = clump.childText("which").map(SaveFileParser::parseInt).orElse(-1);
                id = which >= 0 && which < GIANT_CROPS_1_5.size() ? Optional.of(GIANT_CROPS_1_5.get(which)) : Optional.empty();
            }
            id.ifPresent(cropId -> crops.add(new GiantCropGroup(location, cropId, GIANT_CROP_HARVESTS.get(cropId), 1)));
        }
        return crops;
    }

    private static List<GiantCropGroup> groupGiantCrops(List<GiantCropGroup> crops) {
        if (crops.isEmpty()) {
            return null;
        }
        Map<GiantCropGroup, Integer> counts = new LinkedHashMap<>();
        for (GiantCropGroup crop : crops) {
            counts.merge(new GiantCropGroup(crop.location(), crop.cropId(), crop.harvestId(), 1), crop.count(), Integer::sum);
        }
        return counts.entrySet().stream()
                .map(e -> new GiantCropGroup(e.getKey().location(), e.getKey().cropId(), e.getKey().harvestId(), e.getValue()))
                .sorted(Comparator.comparing(GiantCropGroup::location).thenComparing(GiantCropGroup::cropId))
                .toList();
    }

    /** 루트에 있는 {@code <goldenWalnutsFound>}, {@code <goldenWalnuts>}, {@code <limitedNutDrops>}, {@code <collectedNutTracker>}. 오래된 세이브에는 없다. */
    private static GoldenWalnutData goldenWalnuts(Map<String, String> root, XmlNode limitedNutDrops, XmlNode collectedNuts) {
        if (!root.containsKey("goldenWalnutsFound")) {
            return null;
        }
        Map<String, Integer> drops = limitedNutDrops == null ? Map.of() : readIntDictionary(limitedNutDrops);
        return new GoldenWalnutData(parseInt(root.get("goldenWalnutsFound")), parseInt(root.get("goldenWalnuts")), drops, collectedNuts(root, collectedNuts));
    }

    /** 1.6은 문자열 목록이고, 1.5는 string→boolean 딕셔너리다. */
    private static List<String> collectedNuts(Map<String, String> root, XmlNode tracker) {
        if (tracker == null) {
            return null;
        }
        Set<String> keys = new TreeSet<>();
        tracker.children("string").stream().map(XmlNode::text).map(String::strip).filter(k -> !k.isEmpty()).forEach(keys::add);
        for (XmlNode item : tracker.children("item")) {
            if (item.child("value").flatMap(XmlNode::firstChildText).filter("true"::equals).isPresent()) {
                item.child("key").flatMap(XmlNode::firstChildText).ifPresent(keys::add);
            }
        }
        if ("true".equals(root.get("goldenCoconutCracked"))) {
            keys.add("GoldenCoconut"); // 게임은 이것만 따로 기록한다
        }
        return List.copyOf(keys);
    }

    /** 세이브는 밤사이에 쓰이므로, 세이브를 열었을 때 시작되는 날의 날씨가 들어 있다. */
    private static String weather(Map<String, String> root) {
        if (!root.containsKey("isRaining")) {
            return null;
        }
        if ("true".equals(root.get("isLightning"))) return "stormy";
        if ("true".equals(root.get("isRaining"))) return "rainy";
        if ("true".equals(root.get("isSnowing"))) return "snowy";
        if ("true".equals(root.get("isDebrisWeather"))) return "windy";
        return "sunny";
    }

    /**
     * {@code <bundleData>}는 string→string 딕셔너리이고, {@code <bundles>}는 int 꾸러미 번호를
     * {@code <ArrayOfBoolean>}에 잇는다. 1.6 이전 세이브에는 꾸러미 정의가 없어서 꾸러미를 뺀다.
     */
    private static CommunityCenterData communityCenter(XmlNode bundleData, XmlNode bundleProgress, XmlNode player) {
        if (bundleData == null) {
            return null;
        }
        Map<String, String> definitions = new LinkedHashMap<>();
        for (XmlNode item : bundleData.children("item")) {
            Optional<String> key = item.child("key").flatMap(XmlNode::firstChildText);
            Optional<String> value = item.child("value").flatMap(XmlNode::firstChildText);
            if (key.isPresent() && value.isPresent()) {
                definitions.put(key.get(), value.get());
            }
        }
        Map<String, List<Boolean>> progress = new LinkedHashMap<>();
        if (bundleProgress != null) {
            for (XmlNode item : bundleProgress.children("item")) {
                Optional<String> key = item.child("key").flatMap(XmlNode::firstChildText);
                List<Boolean> slots = item.child("value").flatMap(XmlNode::firstChild)
                        .map(array -> array.children("boolean").stream().map(b -> "true".equals(b.text().strip())).toList())
                        .orElse(List.of());
                key.ifPresent(k -> progress.put(k.strip(), slots));
            }
        }
        boolean joja = player.child("mailReceived").stream()
                .flatMap(mail -> mail.children("string").stream())
                .anyMatch(mail -> "JojaMember".equals(mail.text()));
        return new CommunityCenterData(definitions, progress, null, joja);
    }

    private static final Set<String> ROOT_FIELDS = Set.of("year", "currentSeason", "dayOfMonth", "gameVersion",
            "isRaining", "isLightning", "isSnowing", "isDebrisWeather", "goldenWalnuts", "goldenWalnutsFound",
            "goldenCoconutCracked", "lostBooksFound");

    private FarmerData toFarmer(XmlNode farmer, boolean host, Set<String> hostFlags) {
        return new FarmerData(
                parseLong(farmer.childText("UniqueMultiplayerID").orElse(null)),
                farmer.childText("name").orElse(""),
                host,
                parseLong(farmer.childText("money").orElse(null)),
                parseLong(farmer.childText("totalMoneyEarned").orElse(null)),
                readFishCaught(farmer),
                readFriendships(farmer),
                List.copyOf(readIntDictionary(farmer, "cookingRecipes").keySet()),
                readIntDictionary(farmer, "recipesCooked"),
                readSkills(farmer),
                readIntDictionary(farmer, "basicShipped"),
                readIntDictionary(farmer, "craftingRecipes"),
                farmer.child("stats").map(stats -> readIntDictionary(stats, "specificMonstersKilled")).orElse(Map.of()),
                readInts(farmer, "professions").orElse(List.of()),
                readInts(farmer, "achievements").orElse(null),
                readPowers(farmer, hostFlags),
                readQuestsCompleted(farmer),
                null, // 특별 주문의 글이 세이브에 없어서, 일부만 보여 주는 대신 모드로만 받는다
                readInts(farmer, "secretNotesSeen").orElse(null),
                readTools(farmer),
                readMasteryExperience(farmer));
    }

    /** 세이브의 도구 종류({@code xsi:type}) → 전송 형식의 이름. */
    private static final Map<String, String> TOOL_TYPES = Map.of(
            "Hoe", "hoe", "Pickaxe", "pickaxe", "Axe", "axe", "WateringCan", "wateringCan", "Pan", "pan");

    /**
     * 소지품의 {@code <Item xsi:type="Axe">..<upgradeLevel>3</upgradeLevel>}, {@code <trashCanLevel>}, 클린트에게 맡긴
     * {@code <toolBeingUpgraded xsi:type="Axe">}와 {@code <daysLeftForToolUpgrade>}. 같은 도구가 여럿이면 가장 좋은 것.
     */
    private static ToolsData readTools(XmlNode farmer) {
        Map<String, Integer> levels = new HashMap<>();
        farmer.child("items").stream().flatMap(items -> items.children("Item").stream()).forEach(item -> {
            String tool = TOOL_TYPES.get(item.attributes().getOrDefault("type", "")); // 빈 칸은 <Item xsi:nil="true"/>라서 종류가 없다
            if (tool != null) levels.merge(tool, toolLevel(item.childText("upgradeLevel").orElse(null)), Math::max);
        });
        ToolUpgrade upgrading = farmer.child("toolBeingUpgraded")
                .filter(t -> !"true".equals(t.attributes().get("nil")))
                .flatMap(t -> {
                    String type = t.attributes().getOrDefault("type", "");
                    String tool = TOOL_TYPES.get(type);
                    if (tool == null && "GenericTool".equals(type) && t.childText("itemId").orElse("").contains("TrashCan")) tool = "trashCan";
                    if (tool == null) return Optional.empty();
                    int days = Math.max(0, parseInt(farmer.childText("daysLeftForToolUpgrade").orElse(null)));
                    return Optional.of(new ToolUpgrade(tool, toolLevel(t.childText("upgradeLevel").orElse(null)), days));
                })
                .orElse(null);
        return new ToolsData(levels.get("hoe"), levels.get("pickaxe"), levels.get("axe"), levels.get("wateringCan"), levels.get("pan"),
                toolLevel(farmer.childText("trashCanLevel").orElse(null)), upgrading);
    }

    /** 다른 모드가 단계를 늘려도 서버가 받는 범위 안에 둔다. */
    private static int toolLevel(String value) {
        return Math.clamp(parseInt(value), 0, 10);
    }

    /** 1.6은 통계에, 1.5는 {@code <stats>}의 필드에 있다. 1.6은 한 번도 완료하지 않았으면 적지 않는다. */
    private static Integer readQuestsCompleted(XmlNode farmer) {
        Optional<XmlNode> stats = farmer.child("stats");
        Optional<String> count = stat(farmer, "questsCompleted").or(() -> stats.flatMap(s -> s.childText("questsCompleted")));
        return stats.isEmpty() ? null : (int) Math.clamp(parseLong(count.orElse(null)), 0, Integer.MAX_VALUE);
    }

    /** 1.6에서 생겼다. 아직 쌓지 않았으면 세이브에 없다. */
    private static Integer readMasteryExperience(XmlNode farmer) {
        if (farmer.child("stats").flatMap(s -> s.child("Values")).isEmpty()) return null;
        return (int) Math.clamp(parseLong(stat(farmer, "MasteryExp").orElse(null)), 0, Integer.MAX_VALUE);
    }

    /** 1.6의 통계 하나: {@code <stats><Values><item><key><string>K</string></key><value><unsignedInt>V</..>}. */
    private static Optional<String> stat(XmlNode farmer, String key) {
        return farmer.child("stats").flatMap(s -> s.child("Values")).stream()
                .flatMap(v -> v.children("item").stream())
                .filter(i -> i.child("key").flatMap(XmlNode::firstChildText).filter(key::equals).isPresent())
                .findFirst().flatMap(i -> i.child("value")).flatMap(XmlNode::firstChildText);
    }

    /** 희귀한 허수아비 여덟 가지의 id. 이름은 모두 Rarecrow다. */
    private static final List<String> RARECROWS = List.of("110", "113", "126", "136", "137", "138", "139", "140");

    /**
     * @param inLocations 세워 둔 것과 상자에 든 것의 id
     */
    private static List<String> rarecrows(Set<String> inLocations, List<XmlNode> farmers) {
        // 여덟 가지를 다 모으면 편지가 온다. 그 뒤에 팔거나 버렸어도 모은 것이다.
        if (farmers.stream().anyMatch(f -> mail(f).contains("RarecrowSociety"))) return RARECROWS;
        Set<String> found = new LinkedHashSet<>(inLocations);
        farmers.stream().flatMap(f -> f.child("items").stream()).flatMap(items -> items.children("Item").stream())
                .filter(item -> item.childText("name").filter("Rarecrow"::equals).isPresent())
                .forEach(item -> item.childText("itemId").or(() -> item.childText("parentSheetIndex")).ifPresent(found::add));
        return RARECROWS.stream().filter(found::contains).toList();
    }

    /** 1.5에서는 메일 플래그가 아니라 농부의 필드였던 특별 아이템: 1.6의 플래그 → 필드. */
    private static final Map<String, String> FLAG_FIELDS = Map.of(
            "HasDwarvishTranslationGuide", "canUnderstandDwarves",
            "HasRustyKey", "hasRustyKey",
            "HasClubCard", "hasClubCard",
            "HasSpecialCharm", "hasSpecialCharm",
            "HasSkullKey", "hasSkullKey",
            "HasMagnifyingGlass", "hasMagnifyingGlass",
            "HasDarkTalisman", "hasDarkTalisman",
            "HasMagicInk", "hasMagicInk",
            "HasTownKey", "HasTownKey");

    /** 받은 메일과, 1.5 세이브면 특별 아이템 필드에 해당하는 플래그. */
    private static Set<String> flags(XmlNode farmer) {
        Set<String> flags = new LinkedHashSet<>(mail(farmer));
        FLAG_FIELDS.forEach((flag, field) -> farmer.childText(field).filter("true"::equals).ifPresent(v -> flags.add(flag)));
        return flags;
    }

    /** 카탈로그의 조건을 세이브의 메일, 본 이벤트, 통계와 비교한다. 모드(SnapshotBuilder.ReadPowers)는 게임에 바로 묻는다. */
    private List<String> readPowers(XmlNode farmer, Set<String> hostFlags) {
        Set<String> flags = flags(farmer);
        Set<String> events = farmer.child("eventsSeen").stream()
                .flatMap(e -> e.children().stream()).map(e -> e.text().strip()).collect(Collectors.toSet());
        // 1.6: <stats><Values><item><key><string>Book_Void</string></key><value><unsignedInt>1</unsignedInt>..
        // 부호 없는 수라서 int를 넘는 통계도 있다. 그런 값 하나 때문에 세이브를 거절하지 않도록 long으로 읽는다.
        Set<String> counted = farmer.child("stats").flatMap(s -> s.child("Values")).stream()
                .flatMap(v -> v.children("item").stream())
                .filter(i -> parseLong(i.child("value").flatMap(XmlNode::firstChildText).orElse(null)) > 0)
                .flatMap(i -> i.child("key").flatMap(XmlNode::firstChildText).stream())
                .collect(Collectors.toSet());
        return catalog.powers().all().stream().filter(p -> switch (p.unlock()) {
            case MAIL -> (p.shared() ? hostFlags : flags).contains(p.key());
            case EVENT -> events.contains(p.key());
            case STAT -> counted.contains(p.key());
        }).map(Power::id).toList();
    }

    /** {@code <professions><int>1</int><int>5</int></professions>} */
    private static Optional<List<Integer>> readInts(XmlNode farmer, String name) {
        return farmer.child(name).map(p -> p.children("int").stream().map(XmlNode::text).map(SaveFileParser::parseInt).toList());
    }

    /** {@code <farmingLevel>} 등과, 기술 순서대로 {@code <int>} 여섯 개가 든 {@code <experiencePoints>}. */
    private static Skills readSkills(XmlNode farmer) {
        List<Integer> experience = farmer.child("experiencePoints")
                .map(e -> e.children("int").stream().map(XmlNode::text).map(SaveFileParser::parseInt).toList())
                .orElse(List.of());
        IntFunction<Skill> skill = index -> new Skill(
                farmer.childText(SKILL_LEVEL_FIELDS.get(index)).map(SaveFileParser::parseInt).orElse(0),
                index < experience.size() ? experience.get(index) : 0);
        return new Skills(skill.apply(0), skill.apply(1), skill.apply(2), skill.apply(3), skill.apply(4), skill.apply(5));
    }

    /** 게임의 기술 순서(Farmer.farmingSkill = 0 … luckSkill = 5). */
    private static final List<String> SKILL_LEVEL_FIELDS =
            List.of("farmingLevel", "fishingLevel", "foragingLevel", "miningLevel", "combatLevel", "luckLevel");

    /**
     * {@code <name><item><key><string|int>K</..></key><value><int>V</int></value></item>..} 딕셔너리를 읽는다.
     * 키에 있는 아이템 id는 접두사를 뗀다.
     */
    private Map<String, Integer> readIntDictionary(XmlNode parent, String name) {
        return parent.child(name).map(SaveFileParser::readIntDictionary).orElseGet(LinkedHashMap::new);
    }

    private static Map<String, Integer> readIntDictionary(XmlNode dict) {
        Map<String, Integer> result = new LinkedHashMap<>();
        for (XmlNode item : dict.children("item")) {
            Optional<String> key = item.child("key").flatMap(XmlNode::firstChildText).map(SaveFileParser::unqualify);
            int value = item.child("value").flatMap(XmlNode::firstChildText).map(SaveFileParser::parseInt).orElse(0);
            key.ifPresent(k -> result.put(k, value));
        }
        return result;
    }

    /** {@code <fishCaught><item><key><string>(O)128</string></key><value><ArrayOfInt><int>count</int>...} */
    private Map<String, Integer> readFishCaught(XmlNode farmer) {
        Map<String, Integer> result = new LinkedHashMap<>();
        farmer.child("fishCaught").ifPresent(fc -> {
            for (XmlNode item : fc.children("item")) {
                Optional<String> id = item.child("key").flatMap(XmlNode::firstChildText).map(SaveFileParser::unqualify);
                Optional<Integer> count = item.child("value")
                        .flatMap(XmlNode::firstChild) // ArrayOfInt
                        .flatMap(XmlNode::firstChildText)
                        .map(SaveFileParser::parseInt);
                id.ifPresent(i -> result.put(i, count.orElse(0)));
            }
        });
        return result;
    }

    /** {@code <friendshipData><item><key><string>Abigail</string></key><value><Friendship><Points>..} */
    private Map<String, Integer> readFriendships(XmlNode farmer) {
        Map<String, Integer> result = new LinkedHashMap<>();
        farmer.child("friendshipData").ifPresent(fd -> {
            for (XmlNode item : fd.children("item")) {
                Optional<String> npc = item.child("key").flatMap(XmlNode::firstChildText);
                Optional<Integer> points = item.child("value")
                        .flatMap(v -> v.child("Friendship"))
                        .flatMap(f -> f.childText("Points"))
                        .map(SaveFileParser::parseInt);
                npc.ifPresent(n -> result.put(n, points.orElse(0)));
            }
        });
        return result;
    }

    /** {@code <museumPieces><item><key><Vector2>..</Vector2></key><value><string>96</string></value></item>} */
    private void readMuseumPieces(XmlNode pieces, Set<String> into) {
        for (XmlNode item : pieces.children("item")) {
            item.child("value").flatMap(XmlNode::firstChildText).map(SaveFileParser::unqualify).ifPresent(into::add);
        }
    }

    /** 리더가 가리키는 요소와 그 아래 전부를 {@link XmlNode}로 읽는다. */
    private static XmlNode readSubtree(XMLStreamReader reader) throws XMLStreamException {
        String name = reader.getLocalName();
        Map<String, String> attributes = new LinkedHashMap<>();
        for (int i = 0; i < reader.getAttributeCount(); i++) {
            attributes.put(reader.getAttributeLocalName(i), reader.getAttributeValue(i));
        }
        List<XmlNode> children = new ArrayList<>();
        StringBuilder text = new StringBuilder();
        while (true) {
            int event = reader.next();
            switch (event) {
                case XMLStreamConstants.START_ELEMENT -> children.add(readSubtree(reader));
                case XMLStreamConstants.CHARACTERS, XMLStreamConstants.CDATA -> text.append(reader.getText());
                case XMLStreamConstants.END_ELEMENT -> {
                    return new XmlNode(name, Map.copyOf(attributes), List.copyOf(children), text.toString().trim());
                }
                default -> { }
            }
        }
    }

    static String unqualify(String itemId) {
        return itemId.startsWith(QUALIFIED_OBJECT_PREFIX) ? itemId.substring(QUALIFIED_OBJECT_PREFIX.length()) : itemId;
    }

    private static int parseInt(String value) {
        return value == null || value.isBlank() ? 0 : Integer.parseInt(value.trim());
    }

    private static long parseLong(String value) {
        return value == null || value.isBlank() ? 0L : Long.parseLong(value.trim());
    }
}
