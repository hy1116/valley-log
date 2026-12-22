using System;
using System.Collections.Generic;

namespace ValleyLog.Sync
{
    // PUT /api/ingest/snapshot의 전송 형식(서버의 com.valleylog.farm.FarmSnapshot).

    public sealed record FarmSnapshot(
        DateTimeOffset? CapturedAt,
        string? GameVersion,
        string? FarmName,
        GameDate Date,
        IReadOnlyList<FarmerData> Farmers,
        IReadOnlyList<string> MuseumDonations,
        string? SmapiVersion = null,
        IReadOnlyList<InstalledMod>? Mods = null,
        string? InstallId = null,
        CommunityCenterData? CommunityCenter = null,
        string? Weather = null,
        int? TimeOfDay = null,
        IReadOnlyDictionary<string, IReadOnlyList<int>>? ItemsOwned = null,
        GoldenWalnutData? GoldenWalnuts = null,
        IReadOnlyList<PlantedCrop>? Crops = null,
        BuildingsData? Buildings = null,
        UnlockedAreas? UnlockedAreas = null,
        IReadOnlyList<PlantedFruitTree>? FruitTrees = null,
        IReadOnlyList<GiantCropGroup>? GiantCrops = null,
        IReadOnlyDictionary<string, string>? ItemNames = null,
        IReadOnlyList<ItemStorage>? Storages = null,
        int? LostBooksFound = null,
        IReadOnlyDictionary<string, string>? ModFish = null,
        IReadOnlyList<ModCrop>? ModCrops = null,
        IReadOnlyDictionary<string, ModVillager>? ModVillagers = null,
        IReadOnlyList<int>? BooksellerDays = null,
        IReadOnlyList<string>? Rarecrows = null);

    /// <summary>
    /// 클린트가 업그레이드하는 도구의 단계: 0 기본, 1 구리, 2 강철, 3 금, 4 이리듐. 선광 냄비는 1(구리)부터 시작한다.
    /// 소지품에 없는 도구(클린트에게 맡긴 것도)는 null이다.
    /// </summary>
    /// <param name="Pan">선광 냄비. 없으면 null.</param>
    /// <param name="TrashCan">쓰레기통. 소지품이 아니라 농부에게 붙어 있다.</param>
    /// <param name="Upgrading">클린트에게 맡긴 도구. 없으면 null.</param>
    public sealed record ToolsData(
        int? Hoe,
        int? Pickaxe,
        int? Axe,
        int? WateringCan,
        int? Pan,
        int TrashCan,
        ToolUpgrade? Upgrading);

    /// <param name="Tool">hoe, pickaxe, axe, wateringCan, pan 또는 trashCan.</param>
    /// <param name="Level">업그레이드가 끝나면 될 단계.</param>
    /// <param name="DaysLeft">끝나기까지 남은 일수. 0이면 다 되어서 찾으러 가면 된다.</param>
    public sealed record ToolUpgrade(string Tool, int Level, int DaysLeft);

    /// <summary>사귈 수 있는 주민(키는 내부 이름). 기본 게임 주민도 들어가고, 서버가 다른 모드의 주민만 골라 보여 준다.</summary>
    /// <param name="Name">게임 언어로 된 이름.</param>
    /// <param name="Datable">연애할 수 있다(꽃다발을 주기 전에는 하트가 8에서 멈춘다).</param>
    public sealed record ModVillager(string Name, bool Datable);

    /// <summary>
    /// 씨앗 id가 숫자가 아닌(대부분 다른 모드의) 작물. 서버의 작물 수익 계산표와 같은 형식이다.
    /// </summary>
    /// <param name="Id">접두사 없는 씨앗 id(Data/Crops의 키).</param>
    /// <param name="Name">게임 언어로 된 수확물 이름.</param>
    /// <param name="Seasons">spring, summer, fall, winter.</param>
    /// <param name="PhaseDays">성장 단계별 일수.</param>
    /// <param name="RegrowDays">다시 자라는 데 걸리는 일수. 한 번만 수확하면 0.</param>
    /// <param name="Price">수확물의 기본 판매가.</param>
    /// <param name="Category">vegetable, fruit, flower 또는 other.</param>
    /// <param name="SeedPrices">상점(SeedShop, Joja, Sandy, EggFestival) → 조자 회원이 아닐 때의 씨앗 가격.</param>
    public sealed record ModCrop(
        string Id,
        string Name,
        string HarvestId,
        IReadOnlyList<string> Seasons,
        IReadOnlyList<int> PhaseDays,
        int RegrowDays,
        int HarvestMin,
        int HarvestMax,
        double ExtraHarvestChance,
        int Price,
        string Category,
        bool Trellis,
        bool Paddy,
        IReadOnlyDictionary<string, int> SeedPrices);

    /// <summary>
    /// 아이템을 넣어 두는 곳 하나와 그 안의 아이템. ItemsOwned와 같은 아이템을 곳마다 나눠 센 것이다.
    /// 보관함을 함께 쓰는 주니모 상자들은 하나로 보낸다.
    /// </summary>
    /// <param name="Kind">inventory(농부의 소지품), fridge(냉장고, 미니 냉장고), junimo(주니모 상자), chest(그 밖의 상자).</param>
    /// <param name="Place">게임 언어로 된 장소 이름. 소지품과 주니모 상자는 null.</param>
    /// <param name="X">놓인 칸. 농가의 냉장고, 소지품, 주니모 상자는 null.</param>
    /// <param name="Color">플레이어가 고른 상자 색("#rrggbb"). 고르지 않았으면 null.</param>
    /// <param name="Name">소지품이면 농부 이름, 상자면 게임 언어로 된 상자 종류(예: "큰 상자").</param>
    /// <param name="Items">접두사 없는 id → 개수(품질 합계).</param>
    public sealed record ItemStorage(
        string Kind,
        string? Place,
        int? X,
        int? Y,
        string? Color,
        string? Name,
        IReadOnlyDictionary<string, int> Items);

    /// <summary>갈 수 있게 된 먼 곳. 모든 플레이어가 함께 쓴다.</summary>
    /// <param name="Desert">버스를 고쳤다.</param>
    /// <param name="Island">윌리의 배를 고쳤다.</param>
    public sealed record UnlockedAreas(bool Desert, bool Island);

    /// <summary>로빈이 하는 일: 농장 건물, 호스트의 농가, 마을 업그레이드.</summary>
    /// <param name="HouseUpgradeLevel">호스트의 농가: 0~3(부엌, 아기방, 지하실).</param>
    /// <param name="HouseUpgradeDaysLeft">진행 중인 농가 업그레이드가 끝나기까지의 일수. 없으면 null.</param>
    /// <param name="Farm">농장의 모든 건물.</param>
    /// <param name="PamHouse">팸의 집을 지었다.</param>
    /// <param name="Shortcuts">마을 지름길을 만들었다.</param>
    public sealed record BuildingsData(
        int HouseUpgradeLevel,
        int? HouseUpgradeDaysLeft,
        IReadOnlyList<FarmBuilding> Farm,
        bool PamHouse,
        bool Shortcuts);

    /// <param name="Type">세이브에 쓰인 건물 종류. 예: "Big Coop". 짓는 중이면 완성될 종류.</param>
    /// <param name="ConstructionDaysLeft">완성까지 남은 일수. 이미 서 있으면 null.</param>
    /// <param name="UpgradeDaysLeft">진행 중인 업그레이드(이 종류의 다음 건물로)가 끝나기까지의 일수. 없으면 null.</param>
    public sealed record FarmBuilding(string Type, int? ConstructionDaysLeft = null, int? UpgradeDaysLeft = null);

    /// <summary>
    /// 한 장소에서 같은 작물이 같은 상태로 자라는 밭.
    /// </summary>
    /// <param name="Location">Farm, Greenhouse 또는 IslandWest(진저섬 농장).</param>
    /// <param name="SeedId">접두사 없는 씨앗 id(Data/Crops의 키).</param>
    /// <param name="HarvestId">접두사 없는 수확물 id.</param>
    /// <param name="Name">게임 언어로 된 수확물 이름. 모드 작물도 읽을 수 있게 한다.</param>
    /// <param name="Price">수확물의 기본 판매가.</param>
    /// <param name="Tiles">칸 수.</param>
    /// <param name="DaysToHarvest">매일 물을 줄 때 수확까지 남은 일수(0 = 수확 가능). 시들었으면 null.</param>
    /// <param name="RegrowDays">첫 수확 뒤 다음 수확까지의 일수. 없으면 0.</param>
    /// <param name="Fertilizer">접두사 없는 비료 id. 예: "368". 없으면 null.</param>
    /// <param name="Watered">오늘 물을 줬다.</param>
    /// <param name="Dead">시들었다(예: 계절이 지남).</param>
    public sealed record PlantedCrop(
        string Location,
        string SeedId,
        string? HarvestId,
        string? Name,
        int? Price,
        int Tiles,
        int? DaysToHarvest,
        int RegrowDays,
        string? Fertilizer,
        bool Watered,
        bool Dead);

    /// <summary>
    /// 한 장소에서 같은 종류가 같은 상태인 과일나무. 그루터기는 뺀다.
    /// </summary>
    /// <param name="Location">Farm, Greenhouse 또는 IslandWest(진저섬 농장).</param>
    /// <param name="TreeId">접두사 없는 묘목 id(Data/FruitTrees의 키).</param>
    /// <param name="FruitId">접두사 없는 열매 id. 모르면 null.</param>
    /// <param name="Name">게임 언어로 된 열매 이름. 모드 나무도 읽을 수 있게 한다.</param>
    /// <param name="Price">열매의 기본 판매가.</param>
    /// <param name="Trees">그루 수.</param>
    /// <param name="DaysToMature">다 자랄 때까지 남은 일수. 다 자랐으면 0.</param>
    /// <param name="Fruits">한 그루에 지금 달린 열매(최대 3개).</param>
    /// <param name="Quality">지금 열리는 열매의 품질: 0 일반, 1 은, 2 금, 3 이리듐.</param>
    public sealed record PlantedFruitTree(
        string Location,
        string TreeId,
        string? FruitId,
        string? Name,
        int? Price,
        int Trees,
        int DaysToMature,
        int Fruits,
        int Quality);

    /// <param name="Location">Farm, Greenhouse 또는 IslandWest(진저섬 농장).</param>
    /// <param name="CropId">Data/GiantCrops의 키. 예: "Cauliflower".</param>
    /// <param name="HarvestId">접두사 없는, 거대 작물이 되기 전의 수확물 id. 모르면 null.</param>
    /// <param name="Count">거대 작물 수.</param>
    public sealed record GiantCropGroup(string Location, string CropId, string? HarvestId, int Count);

    /// <summary>진저섬의 황금 호두. 모든 플레이어가 함께 쓴다.</summary>
    /// <param name="Found">지금까지 찾은 호두(기본 게임은 130개).</param>
    /// <param name="Held">아직 쓰지 않은 호두.</param>
    /// <param name="LimitedDrops">개수가 정해진 곳에서 지금까지 찾은 호두(예: "IslandFishing" → 5개 중 3).</param>
    /// <param name="Collected">한 번씩 얻는 자리 중 찾은 곳(예: "Bush_IslandEast_17_37"). 처음 깬 황금 코코넛은 "GoldenCoconut"이다.</param>
    public sealed record GoldenWalnutData(int Found, int Held, IReadOnlyDictionary<string, int> LimitedDrops, IReadOnlyList<string>? Collected = null);

    /// <summary>
    /// 이 세이브의 마을회관 꾸러미. 섞이거나 모드로 바뀔 수 있다.
    /// </summary>
    /// <param name="BundleData">"방/번호" → 게임이 저장하는 그대로의 꾸러미 정의.</param>
    /// <param name="BundleProgress">꾸러미 번호 → 아이템 칸마다 기부했는지.</param>
    /// <param name="ItemNames">꾸러미의 모든 아이템에 대해, 접두사 없는 아이템 id → 게임 언어로 된 표시 이름.</param>
    /// <param name="Joja">조자 회원권을 샀는지(꾸러미가 조자 개발 사업으로 바뀐다).</param>
    public sealed record CommunityCenterData(
        IReadOnlyDictionary<string, string> BundleData,
        IReadOnlyDictionary<string, IReadOnlyList<bool>> BundleProgress,
        IReadOnlyDictionary<string, string> ItemNames,
        bool Joja);

    /// <summary>보내는 쪽(호스트) 플레이어의 게임에 설치된 SMAPI 모드.</summary>
    /// <param name="NexusId">Nexus Mods 페이지 번호. manifest에 없으면 null.</param>
    public sealed record InstalledMod(string Id, string Name, string Version, string? Author, int? NexusId = null);

    public sealed record GameDate(int Year, string Season, int Day);

    /// <param name="FishCaught">접두사 없는 아이템 id → 잡은 수.</param>
    /// <param name="FriendshipPoints">주민 내부 이름 → 호감도 점수.</param>
    /// <param name="CookingRecipesKnown">배운 요리 레시피 이름.</param>
    /// <param name="ItemsShipped">접두사 없는 아이템 id → 출하한 수(출하 도감).</param>
    /// <param name="CraftingRecipes">배운 제작 레시피 이름 → 제작한 횟수.</param>
    /// <param name="MonstersKilled">몬스터 내부 이름 → 처치한 수(모험가 길드 목표).</param>
    /// <param name="RecipesCooked">접두사 없는 요리 id → 요리한 횟수.</param>
    /// <param name="Skills">음식이나 장비 버프를 뺀 기술 레벨.</param>
    /// <param name="Professions">게임이 쓰는 직업 id(1 경작인, 4 장인, 5 농경학자, …).</param>
    /// <param name="Achievements">달성한 업적의 게임 번호(Data/Achievements의 키).</param>
    /// <param name="Powers">얻은 특별 아이템과 능력의 id(Data/Powers의 키).</param>
    /// <param name="QuestsCompleted">완료한 도움 필요함 요청과 특별 주문의 수. 심부름꾼 업적이 세는 수다.</param>
    /// <param name="Quests">일지에 있는 퀘스트와 특별 주문. 게임이 숨기는 비밀 퀘스트는 뺀다.</param>
    /// <param name="SecretNotes">읽은 비밀 쪽지와 일지 조각(1001부터)의 번호(Data/SecretNotes의 키).</param>
    /// <param name="Tools">도구 업그레이드 단계.</param>
    /// <param name="MasteryExperience">다섯 기술이 모두 10레벨이 된 뒤 쌓은 마스터리 경험치.</param>
    public sealed record FarmerData(
        long UniqueId,
        string Name,
        bool Host,
        long Money,
        long TotalMoneyEarned,
        IReadOnlyDictionary<string, int> FishCaught,
        IReadOnlyDictionary<string, int> FriendshipPoints,
        IReadOnlyList<string>? CookingRecipesKnown = null,
        IReadOnlyDictionary<string, int>? RecipesCooked = null,
        Skills? Skills = null,
        IReadOnlyDictionary<string, int>? ItemsShipped = null,
        IReadOnlyDictionary<string, int>? CraftingRecipes = null,
        IReadOnlyDictionary<string, int>? MonstersKilled = null,
        IReadOnlyList<int>? Professions = null,
        IReadOnlyList<int>? Achievements = null,
        IReadOnlyList<string>? Powers = null,
        int? QuestsCompleted = null,
        IReadOnlyList<QuestData>? Quests = null,
        IReadOnlyList<int>? SecretNotes = null,
        ToolsData? Tools = null,
        int? MasteryExperience = null);

    /// <summary>일지에 보이는 퀘스트. 글은 게임 언어로 되어 있어서 모드가 넣은 퀘스트도 읽을 수 있다.</summary>
    /// <param name="Kind">special(특별 주문), daily(도움 필요함 요청) 또는 story(그 밖의 퀘스트).</param>
    /// <param name="DaysLeft">기한까지 남은 일수(1 = 오늘까지). 기한이 없거나 끝낸 퀘스트면 null.</param>
    /// <param name="MoneyReward">보상으로 받는 골드. 없으면 null.</param>
    /// <param name="Complete">끝냈지만 일지에서 보상을 아직 받지 않았다.</param>
    public sealed record QuestData(
        string Kind,
        string Title,
        string? Description,
        IReadOnlyList<QuestObjective> Objectives,
        int? DaysLeft = null,
        int? MoneyReward = null,
        bool Complete = false);

    /// <param name="Count">지금까지 한 수. 특별 주문만 따로 세고, 나머지는 글에 들어 있어서 null.</param>
    /// <param name="Total">필요한 수. Count가 null이면 null.</param>
    public sealed record QuestObjective(string Text, int? Count = null, int? Total = null);

    public sealed record Skills(Skill Farming, Skill Fishing, Skill Foraging, Skill Mining, Skill Combat, Skill Luck);

    /// <param name="Level">기본 레벨(0~10).</param>
    /// <param name="Experience">이 기술의 총 경험치.</param>
    public sealed record Skill(int Level, int Experience);
}
