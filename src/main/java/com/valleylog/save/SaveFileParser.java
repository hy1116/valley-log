package com.valleylog.save;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.IntFunction;
import java.util.stream.Collectors;

import javax.xml.stream.XMLInputFactory;
import javax.xml.stream.XMLStreamConstants;
import javax.xml.stream.XMLStreamException;
import javax.xml.stream.XMLStreamReader;

import org.springframework.stereotype.Component;

import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.BuildingsData;
import com.valleylog.farm.FarmSnapshot.CommunityCenterData;
import com.valleylog.farm.FarmSnapshot.FarmBuildingState;
import com.valleylog.farm.FarmSnapshot.FarmerData;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.farm.FarmSnapshot.GoldenWalnutData;
import com.valleylog.farm.FarmSnapshot.PlantedCrop;
import com.valleylog.farm.FarmSnapshot.Skill;
import com.valleylog.farm.FarmSnapshot.Skills;

/**
 * Streams a Stardew Valley main save file ({@code <SaveGame>} XML) and extracts only the parts
 * needed for progress tracking. Supports the 1.5 and 1.6 save layouts.
 */
@Component
public class SaveFileParser {

    private static final String QUALIFIED_OBJECT_PREFIX = "(O)";

    private final XMLInputFactory factory;

    public SaveFileParser() {
        factory = XMLInputFactory.newFactory();
        // Uploaded files are untrusted: never resolve DTDs or external entities (XXE).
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
        // The location being read (SaveGame/locations/GameLocation) and its tilled soil.
        String locationName = null;
        XmlNode terrainFeatures = null;
        List<PlantedCrop> cropTiles = new ArrayList<>();
        // Buildings of the location being read (only the farm's are kept): their simple fields, not their insides.
        List<Map<String, String>> locationBuildings = new ArrayList<>();
        List<FarmBuildingState> farmBuildings = new ArrayList<>();

        List<String> path = new ArrayList<>();
        while (reader.hasNext()) {
            int event = reader.next();
            if (event == XMLStreamConstants.END_ELEMENT) {
                String ended = path.removeLast();
                if (path.size() == 2 && ended.equals("GameLocation")) {
                    if (terrainFeatures != null && CROP_LOCATIONS.contains(locationName)) {
                        cropTiles.addAll(readCropTiles(locationName, terrainFeatures));
                    }
                    if ("Farm".equals(locationName)) {
                        locationBuildings.stream().map(SaveFileParser::building).flatMap(Optional::stream).forEach(farmBuildings::add);
                    }
                    locationName = null;
                    terrainFeatures = null;
                    locationBuildings = new ArrayList<>();
                }
                continue;
            }
            if (event != XMLStreamConstants.START_ELEMENT) {
                continue;
            }
            String name = reader.getLocalName();
            int depth = path.size() + 1; // depth of this element; root is 1

            if (depth == 1 && !name.equals("SaveGame")) {
                throw new SaveParseException("Not a main save file: root element is <" + name + ">, expected <SaveGame>");
            }
            if (depth == 2 && name.equals("player")) {
                player = readSubtree(reader);
            } else if (depth == 3 && name.equals("Farmer") && path.getLast().equals("farmhands")) {
                farmhands.add(readSubtree(reader)); // 1.6: SaveGame/farmhands/Farmer
            } else if (name.equals("farmhand") && path.contains("locations")) {
                farmhands.add(readSubtree(reader)); // 1.5: farmhand inside a Cabin location
            } else if (name.equals("museumPieces")) {
                readMuseumPieces(readSubtree(reader), museum);
            } else if (depth == 2 && name.equals("bundleData")) {
                bundleData = readSubtree(reader); // 1.6: the save's (possibly remixed or modded) bundles
            } else if (name.equals("bundles") && path.contains("locations")) {
                bundleProgress = readSubtree(reader); // inside the CommunityCenter location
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
            } else if (depth == 2 && name.equals("limitedNutDrops")) {
                limitedNutDrops = readSubtree(reader);
            } else if (depth == 2 && ROOT_FIELDS.contains(name)) {
                rootFields.put(name, reader.getElementText());
            } else {
                path.add(name);
            }
        }

        if (player == null) {
            throw new SaveParseException("Save file has no <player> element");
        }

        List<FarmerData> farmers = new ArrayList<>();
        farmers.add(toFarmer(player, true));
        farmhands.stream()
                .filter(f -> f.childText("name").isPresent()) // unclaimed cabins have a nameless farmhand
                .map(f -> toFarmer(f, false))
                .forEach(farmers::add);

        var date = new GameDate(
                parseInt(rootFields.get("year")),
                rootFields.getOrDefault("currentSeason", "spring"),
                parseInt(rootFields.get("dayOfMonth")));
        String farmName = player.childText("farmName").orElse("");
        return new FarmSnapshot(null, rootFields.get("gameVersion"), farmName, date, List.copyOf(farmers), Set.copyOf(museum),
                null, null, null, communityCenter(bundleData, bundleProgress, player), weather(rootFields), null, null,
                goldenWalnuts(rootFields, limitedNutDrops), groupCrops(cropTiles), buildings(player, farmBuildings));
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

    /** The host's farmhouse and mail flags for the town upgrades; the farm's buildings as read. */
    private static BuildingsData buildings(XmlNode player, List<FarmBuildingState> farm) {
        Set<String> mail = player.child("mailReceived").stream()
                .flatMap(m -> m.children("string").stream()).map(XmlNode::text).collect(Collectors.toSet());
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

    /** Locations whose tilled soil is farmland: the farm, the greenhouse and the Ginger Island farm. */
    private static final Set<String> CROP_LOCATIONS = Set.of("Farm", "Greenhouse", "IslandWest");

    private static boolean inLocation(List<String> path) {
        return path.size() == 3 && path.get(1).equals("locations") && path.get(2).equals("GameLocation");
    }

    /**
     * {@code <terrainFeatures><item><key><Vector2>..</key><value><TerrainFeature xsi:type="HoeDirt"><state>1</state>
     * <fertilizer>(O)368</fertilizer><crop><phaseDays><int>1</int>..</phaseDays><currentPhase>..}: one entry per tile.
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
                    // 1.5 saves write 0 for none.
                    dirt.get().childText("fertilizer").filter(f -> !f.equals("0")).map(f -> Arrays.stream(f.split("\\|")).map(SaveFileParser::unqualify)
                            .collect(Collectors.joining("|"))).orElse(null),
                    dirt.get().childText("state").filter("1"::equals).isPresent(),
                    dead));
        }
        return tiles;
    }

    /**
     * Days until harvest if watered daily, as the mod counts them (CropTiles.DaysToHarvest): the last phase is the
     * grown one, and a grown crop that regrows counts its day of the phase down to 0.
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

    /** Counts equal tiles, as the mod does; null when the save has no tilled soil with crops. */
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

    /** {@code <goldenWalnutsFound>}, {@code <goldenWalnuts>} and {@code <limitedNutDrops>} at the root; older saves have none. */
    private static GoldenWalnutData goldenWalnuts(Map<String, String> root, XmlNode limitedNutDrops) {
        if (!root.containsKey("goldenWalnutsFound")) {
            return null;
        }
        Map<String, Integer> drops = limitedNutDrops == null ? Map.of() : readIntDictionary(limitedNutDrops);
        return new GoldenWalnutData(parseInt(root.get("goldenWalnutsFound")), parseInt(root.get("goldenWalnuts")), drops);
    }

    /** The save is written overnight, so these hold the weather of the day it loads into. */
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
     * {@code <bundleData>} is a string→string dictionary; {@code <bundles>} maps an int bundle index to an
     * {@code <ArrayOfBoolean>}. Saves before 1.6 have no bundle data: their bundles are left out.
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
            "isRaining", "isLightning", "isSnowing", "isDebrisWeather", "goldenWalnuts", "goldenWalnutsFound");

    private FarmerData toFarmer(XmlNode farmer, boolean host) {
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
                farmer.child("professions")
                        .map(p -> p.children("int").stream().map(XmlNode::text).map(SaveFileParser::parseInt).toList())
                        .orElse(List.of()));
    }

    /** {@code <farmingLevel>} etc., and {@code <experiencePoints>} as six {@code <int>} in skill order. */
    private static Skills readSkills(XmlNode farmer) {
        List<Integer> experience = farmer.child("experiencePoints")
                .map(e -> e.children("int").stream().map(XmlNode::text).map(SaveFileParser::parseInt).toList())
                .orElse(List.of());
        IntFunction<Skill> skill = index -> new Skill(
                farmer.childText(SKILL_LEVEL_FIELDS.get(index)).map(SaveFileParser::parseInt).orElse(0),
                index < experience.size() ? experience.get(index) : 0);
        return new Skills(skill.apply(0), skill.apply(1), skill.apply(2), skill.apply(3), skill.apply(4), skill.apply(5));
    }

    /** In the game's skill order (Farmer.farmingSkill = 0 … luckSkill = 5). */
    private static final List<String> SKILL_LEVEL_FIELDS =
            List.of("farmingLevel", "fishingLevel", "foragingLevel", "miningLevel", "combatLevel", "luckLevel");

    /**
     * Reads a {@code <name><item><key><string|int>K</..></key><value><int>V</int></value></item>..} dictionary.
     * Object ids in keys are unqualified.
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

    /** Reads the element the reader is positioned on (and everything below it) into an {@link XmlNode}. */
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
