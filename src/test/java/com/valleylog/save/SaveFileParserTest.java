package com.valleylog.save;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.valleylog.catalog.GameCatalog;
import com.valleylog.farm.FarmSnapshot;
import com.valleylog.farm.FarmSnapshot.FarmerData;
import com.valleylog.farm.FarmSnapshot.GameDate;
import com.valleylog.farm.FarmSnapshot.PlantedCrop;
import com.valleylog.farm.FarmSnapshot.ToolUpgrade;
import com.valleylog.farm.FarmSnapshot.ToolsData;

import tools.jackson.databind.json.JsonMapper;

class SaveFileParserTest {

    private final SaveFileParser parser = new SaveFileParser(new GameCatalog(JsonMapper.builder().build()));

    @Test
    void parsesV16CoopSave() {
        FarmSnapshot save = parse("v16_coop.xml");

        assertThat(save.gameVersion()).isEqualTo("1.6.15");
        assertThat(save.farmName()).isEqualTo("Moonlight");
        assertThat(save.date()).isEqualTo(new GameDate(2, "fall", 17));
        assertThat(save.museumDonations()).containsExactlyInAnyOrder("96", "578", "60");

        assertThat(save.farmers()).extracting(FarmerData::name).containsExactly("Hana", "Joon");
        FarmerData host = save.farmers().getFirst();
        assertThat(host.host()).isTrue();
        assertThat(host.uniqueId()).isEqualTo(-6029473862117289401L);
        assertThat(host.totalMoneyEarned()).isEqualTo(480000);
        assertThat(host.fishCaught()).isEqualTo(Map.of("128", 3, "163", 1, "898", 1, "Goby", 2));
        assertThat(host.friendshipPoints()).containsEntry("Abigail", 2125).containsEntry("Lewis", 999);
        assertThat(host.cookingRecipesKnown()).containsExactly("Fried Egg", "Cookies", "Salad");
        assertThat(host.recipesCooked()).isEqualTo(Map.of("194", 3, "223", 1));
        assertThat(host.skills().farming()).isEqualTo(new FarmSnapshot.Skill(6, 4500));
        assertThat(host.skills().mining()).isEqualTo(new FarmSnapshot.Skill(4, 1500));
        assertThat(host.skills().foraging()).isEqualTo(new FarmSnapshot.Skill(0, 0));

        FarmerData farmhand = save.farmers().get(1);
        assertThat(farmhand.host()).isFalse();
        assertThat(farmhand.fishCaught()).isEqualTo(Map.of("715", 4));
        assertThat(farmhand.friendshipPoints()).isEmpty();
        assertThat(farmhand.skills().farming()).as("missing fields read as level 0").isEqualTo(new FarmSnapshot.Skill(0, 0));

        assertThat(save.communityCenter().bundleData()).containsOnlyKeys("Pantry/0");
        assertThat(save.communityCenter().bundleProgress().get("0")).containsExactly(true, true, false, true);
        assertThat(save.communityCenter().joja()).isFalse();

        assertThat(save.goldenWalnuts()).isEqualTo(
                new FarmSnapshot.GoldenWalnutData(37, 4, Map.of("IslandFishing", 2, "VolcanoMining", 5),
                        List.of("Bush_IslandEast_17_37", "GoldenCoconut", "Mermaid")));
        assertThat(save.lostBooksFound()).isEqualTo(6);

        assertThat(host.professions()).containsExactly(1, 5);
        assertThat(host.achievements()).containsExactly(6, 0);
        assertThat(farmhand.achievements()).as("not in the save").isNull();
        // 읽지 않은 책(0)과 다른 메일은 세지 않는다.
        assertThat(host.powers()).containsExactly("SkullKey", "BearPaw", "Book_Void");
        assertThat(host.questsCompleted()).isEqualTo(12);
        assertThat(host.secretNotes()).containsExactly(24, 1, 1001);
        assertThat(farmhand.secretNotes()).as("not in the save").isNull();
        // 낚싯대는 클린트가 업그레이드하지 않는다. 도끼는 클린트에게 맡겨서 소지품에 없다.
        assertThat(host.tools()).isEqualTo(new ToolsData(0, 3, null, 1, null, 2, new ToolUpgrade("axe", 2, 1)));
        assertThat(farmhand.tools()).isEqualTo(new ToolsData(null, null, null, null, null, 0, null));
        assertThat(host.masteryExperience()).isEqualTo(12000);
        assertThat(farmhand.masteryExperience()).as("no stats in the save").isNull();
        assertThat(save.rarecrows()).as("in a chest, in the backpack and placed").containsExactly("110", "126", "140");
        assertThat(save.booksellerDays()).as("the game picks them from a random number").isNull();
        assertThat(host.quests()).as("the save lacks the texts of special orders").isNull();
        assertThat(farmhand.questsCompleted()).as("no stats in the save").isNull();
        assertThat(farmhand.powers()).as("the skull key is shared by the host").containsExactly("SkullKey");
        // 여기서는 농장의 장소 이름이 땅보다 뒤에 나온다. Town의 땅은 밭이 아니다.
        assertThat(save.crops()).containsExactly(
                new PlantedCrop("Farm", "472", "24", null, null, 1, 0, null, null, false, false),
                new PlantedCrop("Farm", "472", "24", null, null, 2, 3, null, "368", true, false),
                new PlantedCrop("Farm", "472", "24", null, null, 1, null, null, null, false, true),
                new PlantedCrop("Greenhouse", "478", "252", null, null, 1, 2, null, null, true, false));
    }

    @Test
    void readsFruitTreesAndGiantCrops() {
        FarmSnapshot save = parse("v16_coop.xml");

        // 그루터기는 빼고, 다 자란 지 1년이 넘은 나무는 은 품질이다.
        assertThat(save.fruitTrees()).containsExactly(
                new FarmSnapshot.PlantedFruitTree("Farm", "628", "638", null, null, 2, 0, 2, 1),
                new FarmSnapshot.PlantedFruitTree("Farm", "628", "638", null, null, 1, 12, 0, 0));
        // 바위는 거대 작물이 아니다.
        assertThat(save.giantCrops()).containsExactly(new FarmSnapshot.GiantCropGroup("Farm", "Pumpkin", "276", 1));
    }

    @Test
    void readsFarmBuildingsAndUpgrades() {
        FarmSnapshot save = parse("v16_coop.xml");

        assertThat(save.buildings()).isEqualTo(new FarmSnapshot.BuildingsData(2, null, List.of(
                new FarmSnapshot.FarmBuildingState("Barn", null, 2),
                new FarmSnapshot.FarmBuildingState("Deluxe Coop", null, null),
                new FarmSnapshot.FarmBuildingState("Silo", 3, null)), false, true));
    }

    @Test
    void readsUnlockedAreasFromMailFlags() throws IOException {
        assertThat(parse("v16_coop.xml").unlockedAreas()).isEqualTo(new FarmSnapshot.UnlockedAreas(false, false));
        String save = new String(getClass().getResourceAsStream("/saves/v16_coop.xml").readAllBytes(), StandardCharsets.UTF_8);
        for (String bus : List.of("ccVault", "jojaVault")) {
            String open = save.replace("<string>ccPantry</string>", "<string>" + bus + "</string><string>willyBoatFixed</string>");
            assertThat(parser.parse(new ByteArrayInputStream(open.getBytes(StandardCharsets.UTF_8))).unlockedAreas())
                    .isEqualTo(new FarmSnapshot.UnlockedAreas(true, true));
        }
    }

    @Test
    void countsDaysToHarvestLikeTheMod() {
        List<Integer> parsnip = List.of(1, 1, 1, 1, 99999);
        assertThat(SaveFileParser.daysToHarvest(parsnip, 0, 0, false, false)).isEqualTo(4);
        assertThat(SaveFileParser.daysToHarvest(parsnip, 1, 1, false, false)).isEqualTo(2);
        assertThat(SaveFileParser.daysToHarvest(parsnip, 4, 0, false, false)).isZero();
        assertThat(SaveFileParser.daysToHarvest(parsnip, 4, 3, true, false)).isEqualTo(3);
        assertThat(SaveFileParser.daysToHarvest(parsnip, 2, 0, false, true)).isNull();
    }

    @Test
    void parsesV15SaveWithCabinFarmhand() {
        FarmSnapshot save = parse("v15_cabin.xml");

        assertThat(save.farmers()).extracting(FarmerData::name).containsExactly("Old", "Cabin Kid");
        assertThat(save.communityCenter()).as("1.5 saves have no bundle data").isNull();
        assertThat(save.farmers().getFirst().fishCaught()).isEqualTo(Map.of("129", 5));
        assertThat(save.farmers().getFirst().recipesCooked()).isEqualTo(Map.of("194", 2));
        assertThat(save.museumDonations()).containsExactly("101");
        assertThat(save.goldenWalnuts()).as("no walnuts in this save").isNull();
        assertThat(save.lostBooksFound()).isNull();
        assertThat(save.crops()).isNull();
        assertThat(save.fruitTrees()).isNull();
        assertThat(save.giantCrops()).isNull();
        assertThat(save.farmers().getFirst().powers()).as("1.5 has fields instead of mail flags").containsExactly("RustyKey", "ClubCard");
        assertThat(save.farmers().get(1).powers()).containsExactly("RustyKey");
        assertThat(save.farmers().getFirst().questsCompleted()).isEqualTo(7);
    }

    @Test
    void rejectsNonSaveXml() {
        assertThatThrownBy(() -> parser.parse(xml("<Farmer><name>x</name></Farmer>")))
                .isInstanceOf(SaveParseException.class)
                .hasMessageContaining("<SaveGame>");
    }

    @Test
    void rejectsGarbage() {
        assertThatThrownBy(() -> parser.parse(xml("not xml at all"))).isInstanceOf(SaveParseException.class);
    }

    @Test
    void doesNotResolveExternalEntities() {
        String xxe = """
                <?xml version="1.0"?>
                <!DOCTYPE SaveGame [<!ENTITY secret SYSTEM "file:///etc/passwd">]>
                <SaveGame><player><name>&secret;</name></player></SaveGame>
                """;
        assertThatThrownBy(() -> parser.parse(xml(xxe))).isInstanceOf(SaveParseException.class);
    }

    private FarmSnapshot parse(String fixture) {
        try (InputStream in = getClass().getResourceAsStream("/saves/" + fixture)) {
            return parser.parse(in);
        } catch (java.io.IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    private static InputStream xml(String content) {
        return new ByteArrayInputStream(content.getBytes(StandardCharsets.UTF_8));
    }
}
