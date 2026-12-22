package com.valleylog.farm;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * SMAPI 모드가 보내거나 세이브 파일에서 읽은, 한 시점의 농장 전체 상태.
 * {@code PUT /api/ingest/snapshot}의 전송 형식이다.
 *
 * @param capturedAt   게임에서 상태를 읽은 시각. 새 스냅샷이 옛것을 대신한다.
 *                     선택 항목이고, 없으면 서버 시각을 쓴다.
 * @param smapiVersion 보낸 게임의 SMAPI 버전. 세이브를 가져왔으면 null
 * @param mods         호스트의 게임에 설치된 SMAPI 모드. 모르면 null(세이브를 가져왔거나 플레이어가
 *                     공유를 끈 경우)
 * @param installId    이 스냅샷을 보낸 모드 다운로드의 id(SMAPI 콘솔에 보인다)
 * @param communityCenter 세이브의 마을회관 꾸러미. 모르면 null(오래된 클라이언트, 1.5 세이브)
 * @param weather      오늘 마을 날씨: sunny, rainy, greenRain, stormy, snowy 또는 windy. 모르면 null
 * @param timeOfDay    게임이 세는 방식의 시각(1400 = 오후 2시, 2500 = 새벽 1시), 정시 단위. 세이브를 가져왔으면 null
 * @param itemsOwned   소지품과 보관 상자에 있는 아이템: 접두사 없는 id → 품질별 개수
 *                     (일반, 은, 금, 이리듐). 모르면 null(세이브를 가져왔거나 오래된 클라이언트)
 * @param goldenWalnuts 진저섬의 황금 호두. 모르면 null(오래된 클라이언트와 세이브)
 * @param crops        농장, 온실, 진저섬 농장에 심은 작물을 종류와 상태별로 묶은 것.
 *                     모르면 null(오래된 클라이언트)
 * @param buildings    농장 건물, 호스트의 농가, 로빈의 마을 업그레이드. 모르면 null
 * @param unlockedAreas 갈 수 있게 된 먼 곳. 모르면 null(1.5.0까지의 모드)
 * @param fruitTrees   농장, 온실, 진저섬 농장의 과일나무를 종류와 상태별로 묶은 것. 모르면 null(1.12.0까지의 모드)
 * @param giantCrops   농장, 온실, 진저섬 농장의 거대 작물을 종류별로 센 것. 모르면 null(1.12.0까지의 모드)
 * @param itemNames    가진 아이템 중 id가 숫자가 아닌 것(대부분 다른 모드의 아이템)의 게임 언어로 된 이름. 모르면 null
 * @param storages     itemsOwned를 넣어 둔 곳마다 나눠 센 것. 모르면 null(세이브 파일, 1.12.0까지의 모드)
 * @param lostBooksFound 박물관 도서관에 모은 잃어버린 책의 수. 모든 농부가 함께 모은다. 모르면 null(1.13.0까지의 모드)
 * @param modFish      게임의 물고기 도감에 드는 물고기 중 id가 숫자가 아닌 것(대부분 다른 모드의 물고기)의 게임 언어로 된 이름.
 *                     모르면 null(1.14.0까지의 모드, 세이브 파일)
 * @param modCrops     씨앗 id가 숫자가 아닌(대부분 다른 모드의) 작물. 모르면 null(1.14.0까지의 모드, 세이브 파일)
 * @param modVillagers 사귈 수 있는 주민: 내부 이름 → 게임 언어로 된 이름과 연애 가능 여부. 기본 게임 주민도 들어 있고 서버가 걸러 낸다.
 *                     모르면 null(1.15.0까지의 모드, 세이브 파일)
 * @param booksellerDays 이번 계절에 서적상이 마을에 오는 날. 게임이 세이브마다 다르게 정한다.
 *                     모르면 null(1.16.0까지의 모드, 세이브 파일)
 * @param rarecrows    모은 희귀한 허수아비의 id. 세워 둔 것과 소지품·상자에 있는 것이고, 여덟 가지를 다 모아 편지를 받았으면 전부다.
 *                     모르면 null(1.17.0까지의 모드)
 */
public record FarmSnapshot(
        Instant capturedAt,
        @Size(max = 32) String gameVersion,
        @Size(max = 100) String farmName,
        @NotNull @Valid GameDate date,
        @NotEmpty @Size(max = 16) List<@Valid FarmerData> farmers,
        @NotNull @Size(max = 500) Set<@NotBlank @Size(max = 64) String> museumDonations,
        @Size(max = 32) String smapiVersion,
        @Size(max = 1000) List<@Valid InstalledMod> mods,
        @Size(max = 32) String installId,
        @Valid CommunityCenterData communityCenter,
        @Size(max = 16) String weather,
        @Min(0) @Max(2600) Integer timeOfDay,
        @Size(max = 3000) Map<@Size(max = 64) String, @NotNull @Size(min = 4, max = 4) List<@NotNull @Min(0) Integer>> itemsOwned,
        @Valid GoldenWalnutData goldenWalnuts,
        @Size(max = 500) List<@NotNull @Valid PlantedCrop> crops,
        @Valid BuildingsData buildings,
        UnlockedAreas unlockedAreas,
        @Size(max = 300) List<@NotNull @Valid PlantedFruitTree> fruitTrees,
        @Size(max = 100) List<@NotNull @Valid GiantCropGroup> giantCrops,
        @Size(max = 1000) Map<@Size(max = 64) String, @NotBlank @Size(max = 100) String> itemNames,
        @Size(max = 500) List<@NotNull @Valid ItemStorage> storages,
        @Min(0) @Max(1000) Integer lostBooksFound,
        @Size(max = 1000) Map<@Size(max = 64) String, @NotBlank @Size(max = 100) String> modFish,
        @Size(max = 300) List<@NotNull @Valid ModCrop> modCrops,
        @Size(max = 1000) Map<@Size(max = 64) String, @NotNull @Valid ModVillager> modVillagers,
        @Size(max = 10) List<@NotNull @Min(1) @Max(31) Integer> booksellerDays,
        @Size(max = 20) List<@NotBlank @Size(max = 64) String> rarecrows) {

    /**
     * 클린트가 업그레이드하는 도구의 단계: 0 기본, 1 구리, 2 강철, 3 금, 4 이리듐. 선광 냄비는 1(구리)부터 시작한다.
     *
     * @param hoe       소지품에 없으면 null(클린트에게 맡긴 동안에도)
     * @param pan       선광 냄비. 없으면 null
     * @param trashCan  쓰레기통. 소지품이 아니라 농부에게 붙어 있어서 늘 있다
     * @param upgrading 클린트에게 맡긴 도구. 없으면 null
     */
    public record ToolsData(
            @Min(0) @Max(10) Integer hoe,
            @Min(0) @Max(10) Integer pickaxe,
            @Min(0) @Max(10) Integer axe,
            @Min(0) @Max(10) Integer wateringCan,
            @Min(0) @Max(10) Integer pan,
            @Min(0) @Max(10) int trashCan,
            @Valid ToolUpgrade upgrading) {}

    /**
     * @param tool     hoe, pickaxe, axe, wateringCan, pan 또는 trashCan
     * @param level    업그레이드가 끝나면 될 단계
     * @param daysLeft 끝나기까지 남은 일수. 0이면 다 되어서 찾으러 가면 된다
     */
    public record ToolUpgrade(@NotBlank @Size(max = 32) String tool, @Min(0) @Max(10) int level, @Min(0) int daysLeft) {}

    /** @param datable 연애할 수 있다(꽃다발을 주기 전에는 하트가 8에서 멈춘다) */
    public record ModVillager(@NotBlank @Size(max = 100) String name, boolean datable) {}

    /**
     * 다른 모드의 작물. 작물 수익 계산표의 카탈로그 작물({@code catalog/crops.json})과 같은 형식이다.
     *
     * @param id           접두사 없는 씨앗 id(게임 Data/Crops의 키)
     * @param name         플레이어의 언어로 된 수확물 이름
     * @param seasons      spring, summer, fall, winter
     * @param phaseDays    성장 단계별 일수
     * @param regrowDays   다시 자라는 데 걸리는 일수. 한 번만 수확하면 0
     * @param price        수확물의 기본 판매가
     * @param category     vegetable, fruit, flower 또는 other
     * @param seedPrices   상점(SeedShop, Joja, Sandy, EggFestival) → 씨앗 가격
     */
    public record ModCrop(
            @NotBlank @Size(max = 64) String id,
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Size(max = 64) String harvestId,
            @NotEmpty @Size(max = 4) List<@NotBlank @Size(max = 32) String> seasons,
            @NotEmpty @Size(max = 20) List<@NotNull @Min(0) @Max(1000) Integer> phaseDays,
            @Min(0) @Max(1000) int regrowDays,
            @Min(1) @Max(1000) int harvestMin,
            @Min(1) @Max(1000) int harvestMax,
            @DecimalMin("0") @DecimalMax("1") double extraHarvestChance,
            @Min(0) int price,
            @NotBlank @Size(max = 32) String category,
            boolean trellis,
            boolean paddy,
            @NotNull @Size(max = 20) Map<@NotBlank @Size(max = 32) String, @NotNull @Min(0) Integer> seedPrices) {}

    /**
     * 아이템을 넣어 두는 곳 하나. 보관함을 함께 쓰는 주니모 상자들은 하나로 온다.
     *
     * @param kind  inventory(농부의 소지품), fridge(냉장고, 미니 냉장고), junimo(주니모 상자), chest(그 밖의 상자).
     *              나중에 다른 종류가 올 수 있다
     * @param place 플레이어의 언어로 된 장소 이름. 소지품과 주니모 상자는 null
     * @param x     놓인 칸. 농가의 냉장고, 소지품, 주니모 상자는 null
     * @param color 플레이어가 고른 상자 색("#rrggbb"). 고르지 않았으면 null
     * @param name  소지품이면 농부 이름, 상자면 플레이어의 언어로 된 상자 종류(예: "큰 상자")
     * @param items 접두사 없는 id → 개수(품질 합계)
     */
    public record ItemStorage(
            @NotBlank @Size(max = 32) String kind,
            @Size(max = 100) String place,
            Integer x,
            Integer y,
            @Size(max = 7) String color,
            @Size(max = 100) String name,
            @NotNull @Size(max = 300) Map<@NotBlank @Size(max = 64) String, @NotNull @Min(1) Integer> items) {}

    /**
     * @param desert 버스를 고쳤다
     * @param island 윌리의 배를 고쳤다
     */
    public record UnlockedAreas(boolean desert, boolean island) {}

    /**
     * @param houseUpgradeLevel    호스트의 농가: 0~3(부엌, 아기방, 지하실)
     * @param houseUpgradeDaysLeft 진행 중인 농가 업그레이드가 끝나기까지의 일수. 없으면 null
     * @param farm                 농장의 모든 건물
     * @param pamHouse             팸의 집을 지었다
     * @param shortcuts            마을 지름길을 만들었다
     */
    public record BuildingsData(
            @Min(0) @Max(10) int houseUpgradeLevel,
            @Min(0) Integer houseUpgradeDaysLeft,
            @NotNull @Size(max = 300) List<@NotNull @Valid FarmBuildingState> farm,
            boolean pamHouse,
            boolean shortcuts) {}

    /**
     * @param type                 세이브에 쓰인 건물 종류. 예: "Big Coop". 짓는 중이면 완성될 종류
     * @param constructionDaysLeft 완성까지 남은 일수. 이미 서 있으면 null
     * @param upgradeDaysLeft      진행 중인 업그레이드(이 건물의 다음 종류로)가 끝나기까지의 일수. 없으면 null
     */
    public record FarmBuildingState(
            @NotBlank @Size(max = 64) String type,
            @Min(0) Integer constructionDaysLeft,
            @Min(0) Integer upgradeDaysLeft) {}

    /**
     * 한 장소에서 같은 작물이 같은 상태로 자라는 밭.
     *
     * @param location      Farm, Greenhouse 또는 IslandWest(진저섬 농장)
     * @param seedId        접두사 없는 씨앗 id(게임 Data/Crops의 키)
     * @param harvestId     접두사 없는 수확물 id. 모르면 null
     * @param name          플레이어의 언어로 된 수확물 이름. 모드 작물도 읽을 수 있다. 세이브를 가져왔으면 null
     * @param price         수확물의 기본 판매가. 세이브를 가져왔으면 null
     * @param tiles         칸 수
     * @param daysToHarvest 매일 물을 줄 때 수확까지 남은 일수(0 = 수확 가능). 시들었으면 null
     * @param regrowDays    첫 수확 뒤 다음 수확까지의 일수. 없으면 0, 세이브를 가져왔으면 null
     * @param fertilizer    접두사 없는 비료 id("368"). 여러 개면 "|"로 잇는다. 없으면 null
     * @param watered       오늘 물을 줬다
     * @param dead          시들었다. 예: 계절이 지남
     */
    public record PlantedCrop(
            @NotBlank @Size(max = 32) String location,
            @NotBlank @Size(max = 64) String seedId,
            @Size(max = 64) String harvestId,
            @Size(max = 100) String name,
            @Min(0) Integer price,
            @Min(1) int tiles,
            @Min(0) Integer daysToHarvest,
            @Min(0) Integer regrowDays,
            @Size(max = 64) String fertilizer,
            boolean watered,
            boolean dead) {}

    /**
     * 한 장소에서 같은 종류가 같은 상태인 과일나무. 그루터기는 뺀다.
     *
     * @param location     Farm, Greenhouse 또는 IslandWest(진저섬 농장)
     * @param treeId       접두사 없는 묘목 id(게임 Data/FruitTrees의 키). 1.5 세이브면 null
     * @param fruitId      접두사 없는 열매 id. 모르면 null
     * @param name         플레이어의 언어로 된 열매 이름. 세이브를 가져왔으면 null
     * @param price        열매의 기본 판매가. 세이브를 가져왔으면 null
     * @param trees        그루 수
     * @param daysToMature 다 자랄 때까지 남은 일수. 다 자랐으면 0
     * @param fruits       한 그루에 지금 달린 열매(기본 게임은 3개까지)
     * @param quality      지금 열리는 열매의 품질: 0 일반, 1 은, 2 금, 3 이리듐
     */
    public record PlantedFruitTree(
            @NotBlank @Size(max = 32) String location,
            @Size(max = 64) String treeId,
            @Size(max = 64) String fruitId,
            @Size(max = 100) String name,
            @Min(0) Integer price,
            @Min(1) int trees,
            @Min(0) int daysToMature,
            @Min(0) @Max(100) int fruits,
            @Min(0) @Max(3) int quality) {}

    /**
     * @param location  Farm, Greenhouse 또는 IslandWest(진저섬 농장)
     * @param cropId    게임 Data/GiantCrops의 키. 예: "Cauliflower"
     * @param harvestId 접두사 없는, 거대 작물이 되기 전의 수확물 id. 모르면 null
     * @param count     거대 작물 수
     */
    public record GiantCropGroup(
            @NotBlank @Size(max = 32) String location,
            @NotBlank @Size(max = 64) String cropId,
            @Size(max = 64) String harvestId,
            @Min(1) int count) {}

    /**
     * 모든 플레이어가 함께 쓴다.
     *
     * @param found        지금까지 찾은 호두(기본 게임은 130개이고 모드가 늘릴 수 있다)
     * @param held         아직 쓰지 않은 호두
     * @param limitedDrops 개수가 정해진 곳에서 지금까지 찾은 호두. 예: "IslandFishing" → 3(5개 중)
     * @param collected    한 번씩 얻는 자리 중 찾은 곳. 예: "Bush_IslandEast_17_37". 처음 깬 황금 코코넛은 "GoldenCoconut".
     *                     모르면 null(1.9.0까지의 모드)
     */
    public record GoldenWalnutData(
            @Min(0) @Max(1000) int found,
            @Min(0) @Max(1000) int held,
            @Size(max = 100) Map<@NotBlank @Size(max = 64) String, @NotNull @Min(0) Integer> limitedDrops,
            @Size(max = 500) List<@NotBlank @Size(max = 64) String> collected) {}

    /**
     * 세이브가 정의하는 그대로의 꾸러미. 섞이거나 모드로 바뀔 수 있어서 카탈로그에는 없다.
     *
     * @param bundleData     "방/번호" → "name/reward/id count quality .../color/required/sprite/display name"
     * @param bundleProgress 꾸러미 번호 → 아이템 칸마다 기부했는지
     * @param itemNames      아이템 id → 플레이어의 언어로 된 표시 이름. 세이브를 가져왔으면 null
     * @param joja           플레이어가 조자 루트를 골랐는지
     */
    public record CommunityCenterData(
            @NotNull @Size(max = 200) Map<@NotBlank @Size(max = 100) String, @NotNull @Size(max = 2000) String> bundleData,
            @NotNull @Size(max = 200) Map<@NotBlank @Size(max = 32) String, @NotNull @Size(max = 100) List<@NotNull Boolean>> bundleProgress,
            @Size(max = 1000) Map<@Size(max = 100) String, @Size(max = 100) String> itemNames,
            boolean joja) {}

    /** @param nexusId Nexus Mods 페이지 번호. 모르거나 1.5.0 이전 모드가 보냈으면 null */
    public record InstalledMod(
            @NotBlank @Size(max = 200) String id,
            @Size(max = 200) String name,
            @Size(max = 50) String version,
            @Size(max = 200) String author,
            @Min(1) Integer nexusId) {

        InstalledMod withNexusId(Integer nexusId) {
            return new InstalledMod(id, name, version, author, nexusId);
        }
    }

    public record GameDate(@Min(1) int year, @NotBlank @Size(max = 16) String season, @Min(1) @Max(28) int day) {}

    /**
     * @param fishCaught           접두사 없는 아이템 id → 잡은 수
     * @param friendshipPoints     주민 내부 이름 → 호감도 점수(하트 하나에 250)
     * @param cookingRecipesKnown  배운 요리 레시피 이름. 모르면 null(오래된 클라이언트)
     * @param recipesCooked        접두사 없는 요리 id → 요리한 횟수. 모르면 null(오래된 클라이언트)
     * @param skills               기본 기술 레벨(버프 제외). 모르면 null(오래된 클라이언트)
     * @param itemsShipped         접두사 없는 아이템 id → 출하한 수. 모르면 null(오래된 클라이언트)
     * @param craftingRecipes      배운 제작 레시피 이름 → 제작한 횟수. 모르면 null(오래된 클라이언트)
     * @param monstersKilled       몬스터 내부 이름 → 처치한 수. 모르면 null(오래된 클라이언트)
     * @param professions          게임이 쓰는 직업 id(1 경작인, 4 장인, 5 농경학자 …). 모르면 null
     * @param achievements         달성한 업적의 게임 번호. 모르면 null(1.6.0까지의 모드)
     * @param powers               얻은 특별 아이템과 능력의 id(Data/Powers의 키). 모르면 null(1.7.0까지의 모드)
     * @param questsCompleted      완료한 도움 필요함 요청과 특별 주문의 수. 모르면 null(1.8.0까지의 모드)
     * @param quests               일지에 있는 퀘스트와 특별 주문. 모르면 null(1.10.0까지의 모드, 세이브를 가져온 경우)
     * @param secretNotes          읽은 비밀 쪽지와 일지 조각(1001부터)의 번호. 모르면 null(1.11.0까지의 모드)
     * @param tools                도구 업그레이드 단계. 모르면 null(1.16.0까지의 모드)
     * @param masteryExperience    다섯 기술이 모두 10레벨이 된 뒤 쌓은 마스터리 경험치. 모르면 null(1.17.0까지의 모드, 1.5 세이브)
     */
    public record FarmerData(
            long uniqueId,
            @NotBlank @Size(max = 100) String name,
            boolean host,
            long money,
            long totalMoneyEarned,
            @NotNull @Size(max = 1000) Map<@Size(max = 64) String, Integer> fishCaught,
            @NotNull @Size(max = 1000) Map<@Size(max = 64) String, Integer> friendshipPoints,
            @Size(max = 1000) List<@Size(max = 100) String> cookingRecipesKnown,
            @Size(max = 1000) Map<@Size(max = 64) String, Integer> recipesCooked,
            @Valid Skills skills,
            @Size(max = 3000) Map<@Size(max = 64) String, Integer> itemsShipped,
            @Size(max = 1000) Map<@Size(max = 100) String, Integer> craftingRecipes,
            @Size(max = 1000) Map<@Size(max = 64) String, Integer> monstersKilled,
            @Size(max = 100) List<@NotNull Integer> professions,
            @Size(max = 200) List<@NotNull Integer> achievements,
            @Size(max = 500) List<@NotBlank @Size(max = 64) String> powers,
            @Min(0) Integer questsCompleted,
            @Size(max = 100) List<@NotNull @Valid QuestData> quests,
            @Size(max = 500) List<@NotNull Integer> secretNotes,
            @Valid ToolsData tools,
            @Min(0) Integer masteryExperience) {}

    /**
     * 글은 플레이어의 게임 언어로 되어 있다.
     *
     * @param kind        special(특별 주문), daily(도움 필요함 요청) 또는 story(그 밖의 퀘스트)
     * @param daysLeft    기한까지 남은 일수(1 = 오늘까지). 기한이 없거나 끝낸 퀘스트면 null
     * @param moneyReward 보상으로 받는 골드. 없으면 null
     * @param complete    끝냈지만 일지에서 보상을 아직 받지 않았다
     */
    public record QuestData(
            @NotBlank @Size(max = 16) String kind,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 1000) String description,
            @NotNull @Size(max = 20) List<@NotNull @Valid QuestObjective> objectives,
            @Min(0) Integer daysLeft,
            @Min(0) Integer moneyReward,
            boolean complete) {}

    /** @param count 지금까지 한 수. 글에 들어 있거나 셀 수 없으면 null이고, 그때는 total도 null */
    public record QuestObjective(@NotBlank @Size(max = 300) String text, Integer count, Integer total) {}

    public record Skills(
            @NotNull @Valid Skill farming,
            @NotNull @Valid Skill fishing,
            @NotNull @Valid Skill foraging,
            @NotNull @Valid Skill mining,
            @NotNull @Valid Skill combat,
            @NotNull @Valid Skill luck) {}

    /** @param experience 이 기술의 총 경험치 */
    public record Skill(@Min(0) @Max(100) int level, @Min(0) int experience) {}

    public FarmSnapshot withCapturedAt(Instant time) {
        return new FarmSnapshot(time, gameVersion, farmName, date, farmers, museumDonations, smapiVersion, mods, installId,
                communityCenter, weather, timeOfDay, itemsOwned, goldenWalnuts, crops, buildings, unlockedAreas, fruitTrees, giantCrops, itemNames, storages, lostBooksFound, modFish, modCrops, modVillagers, booksellerDays, rarecrows);
    }
}
