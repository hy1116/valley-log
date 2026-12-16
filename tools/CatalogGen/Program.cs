// 설치된 게임의 콘텐츠에서 src/main/resources/catalog/details/*.json을 만든다:
// 한국어 이름과 설명, 카탈로그 항목마다 얻는 방법.
//
//   dotnet run --project tools/CatalogGen -- [<게임 Content 폴더>] [<저장소 루트>]
//
// 물고기, 박물관, 요리, 주민은 src/main/resources/catalog/*.json에 이미 있는 id만 쓴다.
// 무엇을 셀지는 계속 그 파일들이 정한다. 출하, 제작, 몬스터 목표 목록은
// 게임 자체의 규칙을 따르므로 함께 만든다.

using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Content;
using StardewValley.GameData;
using StardewValley.GameData.BigCraftables;
using StardewValley.GameData.Buildings;
using StardewValley.GameData.Characters;
using StardewValley.GameData.Crops;
using StardewValley.GameData.Weapons;
using StardewValley.GameData.Locations;
using StardewValley.GameData.Objects;
using StardewValley.GameData.Shops;

var contentDir = args.Length > 0 ? args[0] : @"C:\Program Files (x86)\Steam\steamapps\common\Stardew Valley\Content";
var repoRoot = args.Length > 1 ? args[1] : FindRepoRoot();
var catalogDir = Path.Combine(repoRoot, "src", "main", "resources", "catalog");
var outDir = Path.Combine(catalogDir, "details");
Directory.CreateDirectory(outDir);

var game = new Game(new ContentManager(new GameServiceContainer(), contentDir));
// 이 도감들은 게임 자체의 규칙을 따르므로 목록도 만든다.
WriteList("shipping", Generators.ShippingList(game));
WriteList("crafting", Generators.CraftingList(game));
WriteList("monsters", Generators.MonsterGoalList(game));
WriteList("achievements", Generators.AchievementList(game));
WriteList("powers", Generators.PowerList(game));
WriteList("crops", Generators.CropList(game));
WriteList("buildings", Generators.BuildingList(game));
Write("shipping", Generators.Shipping(game, CatalogIds("shipping")));
Write("crafting", Generators.Crafting(game, CatalogIds("crafting")));
Write("monsters", Generators.MonsterGoals(game, CatalogIds("monsters")));
Write("achievements", Generators.Achievements(game, CatalogIds("achievements")));
Write("powers", Generators.Powers(game, CatalogIds("powers")));
Write("crops", Generators.Crops(game, CatalogIds("crops")));
Write("buildings", Generators.Buildings(game, CatalogIds("buildings")));
// 도감이 아니다. 가격 검색에 쓰는 모든 아이템의 가격과 파는 곳.
WriteTo(Path.Combine(catalogDir, "prices.json"), Generators.Prices(game));
Write("fish", Generators.Fish(game, CatalogIds("fish")));
Write("museum", Generators.Museum(game, CatalogIds("museum")));
Write("cooking", Generators.Cooking(game, CatalogIds("cooking")));
Write("villagers", Generators.Villagers(game, CatalogIds("villagers")));
// 아이템과 이름이 세이브마다 다른 마을회관 꾸러미용(섞이거나 모드로 바뀔 수 있다).
Write("items", Generators.ItemNames(game));
Write("bundles", Generators.BundleNames(game));
Write("bundleItems", Generators.BundleItems(game, Generators.BundleItemIds(game)
    .Except(new[] { "fish", "museum", "cooking" }.SelectMany(CatalogIds)).ToList()));
Write("bundleRewards", Generators.BundleRewards(game,
    new[] { "fish", "museum", "cooking", "shipping" }.SelectMany(CatalogIds).Concat(Generators.BundleItemIds(game))));
return;

List<string> CatalogIds(string name)
{
    var json = JsonNode.Parse(File.ReadAllText(Path.Combine(catalogDir, name + ".json")))!.AsArray();
    return json.Select(e => (string)e!["id"]!).ToList();
}

void Write(string name, JsonObject details)
{
    var options = new JsonSerializerOptions { WriteIndented = true, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    File.WriteAllText(Path.Combine(outDir, name + ".json"), details.ToJsonString(options) + "\n");
    Console.WriteLine($"{name}: {details.Count} entries");
}

void WriteTo(string path, JsonObject data)
{
    var options = new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    // 한 줄에 항목 하나씩. 들여쓴 파일만큼 크지 않으면서 diff를 보기 좋다.
    var lines = data.Select(p => $"  {JsonSerializer.Serialize(p.Key)}: {p.Value!.ToJsonString(options)}");
    File.WriteAllText(path, "{\n" + string.Join(",\n", lines) + "\n}\n");
    Console.WriteLine($"{Path.GetFileName(path)}: {data.Count} entries");
}

void WriteList(string name, IEnumerable<JsonObject> entries)
{
    var options = new JsonSerializerOptions { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    var lines = entries.Select(e => "  " + e.ToJsonString(options).Replace("\":", "\": ").Replace(",\"", ", \"")).ToList();
    File.WriteAllText(Path.Combine(catalogDir, name + ".json"), "[\n" + string.Join(",\n", lines) + "\n]\n");
    Console.WriteLine($"{name} list: {lines.Count} entries");
}

static string FindRepoRoot()
{
    for (var dir = new DirectoryInfo(Directory.GetCurrentDirectory()); dir != null; dir = dir.Parent)
        if (File.Exists(Path.Combine(dir.FullName, "settings.gradle.kts"))) return dir.FullName;
    throw new InvalidOperationException("Run inside the repository or pass the repo root.");
}

/// <summary>토큰이 든 글자를 한국어로 바꾼 게임 데이터.</summary>
sealed class Game
{
    private static readonly Regex LocalizedText = new(@"\[LocalizedText ([^:\]]+):([^\]\s]+)[^\]]*\]");
    private readonly ContentManager content;
    private readonly Dictionary<string, Dictionary<string, string>> strings = new();

    public Game(ContentManager content)
    {
        this.content = content;
        Objects = content.Load<Dictionary<string, ObjectData>>("Data/Objects");
        Locations = content.Load<Dictionary<string, LocationData>>("Data/Locations");
        Characters = content.Load<Dictionary<string, CharacterData>>("Data/Characters");
        Shops = content.Load<Dictionary<string, ShopData>>("Data/Shops");
        Fish = content.Load<Dictionary<string, string>>("Data/Fish");
        CookingRecipes = content.Load<Dictionary<string, string>>("Data/CookingRecipes");
        CookingChannel = content.Load<Dictionary<string, string>>("Data/TV/CookingChannel");
        GiftTastes = content.Load<Dictionary<string, string>>("Data/NPCGiftTastes");
        Monsters = LoadLocalized("Data/Monsters");
        BigCraftables = content.Load<Dictionary<string, BigCraftableData>>("Data/BigCraftables");
        CraftingRecipes = content.Load<Dictionary<string, string>>("Data/CraftingRecipes");
        MonsterSlayerQuests = content.Load<Dictionary<string, MonsterSlayerQuestData>>("Data/MonsterSlayerQuests");
        Weapons = content.Load<Dictionary<string, WeaponData>>("Data/Weapons");
        Hats = LoadLocalized("Data/hats");
        Crops = content.Load<Dictionary<string, CropData>>("Data/Crops");
        FarmBuildings = content.Load<Dictionary<string, BuildingData>>("Data/Buildings");
    }

    public Dictionary<string, BuildingData> FarmBuildings { get; }

    public Dictionary<string, CropData> Crops { get; }

    public Dictionary<string, BigCraftableData> BigCraftables { get; }
    public Dictionary<string, string> CraftingRecipes { get; }
    public Dictionary<string, MonsterSlayerQuestData> MonsterSlayerQuests { get; }
    public Dictionary<string, WeaponData> Weapons { get; }
    public Dictionary<string, string> Hats { get; }

    /// <summary>흔한 종류의 접두사 있는 아이템 id로 찾는 한국어 이름. 접두사가 없으면 일반 아이템이다.</summary>
    public string? ItemName(string id)
    {
        if (id.StartsWith("(BC)"))
            return BigCraftables.TryGetValue(id[4..], out var bc) ? Text(bc.DisplayName) : null;
        if (id.StartsWith("(W)"))
            return Weapons.TryGetValue(id[3..], out var weapon) ? Text(weapon.DisplayName) : null;
        if (id.StartsWith("(H)"))
            return Hats.TryGetValue(id[3..], out var hat) && hat.Split('/') is { Length: > 5 } f ? f[5] : null;
        return ObjectName(id);
    }

    /// <summary>Data/Monsters의 한국어 몬스터 이름. 없으면 내부 이름.</summary>
    public string MonsterName(string id) =>
        Monsters.TryGetValue(id, out var raw) && raw.Split('/') is { Length: > 14 } f && f[14].Length > 0 ? f[14] : id;

    public Dictionary<string, ObjectData> Objects { get; }
    public Dictionary<string, LocationData> Locations { get; }
    public Dictionary<string, CharacterData> Characters { get; }
    public Dictionary<string, ShopData> Shops { get; }
    public Dictionary<string, string> Fish { get; }
    public Dictionary<string, string> CookingRecipes { get; }
    public Dictionary<string, string> CookingChannel { get; }
    public Dictionary<string, string> GiftTastes { get; }
    public Dictionary<string, string> Monsters { get; }

    /// <summary>[LocalizedText Strings\File:Key] 토큰을 한국어로 바꾼다.</summary>
    public string Text(string? text) =>
        text == null ? "" : LocalizedText.Replace(text, m => String(m.Groups[1].Value, m.Groups[2].Value) ?? m.Value).Replace("^", "\n").Trim();

    public T Load<T>(string asset) => content.Load<T>(asset);

    /// <summary>기본 꾸러미 정의("방/번호" → "name/reward/items/..."), 영어 또는 한국어.</summary>
    public Dictionary<string, string> Bundles(bool localized) =>
        content.Load<Dictionary<string, string>>(localized ? "Data/Bundles.ko-KR" : "Data/Bundles");

    /// <summary>한국어 문자열 테이블 전체. 예: Strings/BundleNames.</summary>
    public Dictionary<string, string> StringTable(string file)
    {
        String(file, "");
        return strings[file];
    }

    public string? String(string file, string key)
    {
        file = file.Replace('\\', '/');
        if (!strings.TryGetValue(file, out var table))
            strings[file] = table = LoadLocalized(file);
        return table.TryGetValue(key, out var value) ? value : null;
    }

    /// <summary>
    /// 만든 재료의 이름을 따는 아이템(예: "말린 사과"). 한국어 표시 이름은 앞부분("말린")뿐이고 설명에는 재료가 들어갈
    /// "{0}"이 있어서, 재료가 정해지지 않은 아이템에 따로 이름을 붙인다.
    /// </summary>
    private static readonly Dictionary<string, (string Name, string Ingredient)> FlavoredItems = new()
    {
        ["DriedFruit"] = ("말린 과일", "과일"),
        ["DriedMushrooms"] = ("말린 버섯", "버섯"),
        ["SmokedFish"] = ("훈제 생선", "생선"),
    };

    /// <summary>접두사가 있거나 없는 일반 아이템 id의 한국어 표시 이름. 다른 종류의 아이템이면 null.</summary>
    public string? ObjectName(string id)
    {
        if (id.StartsWith("(O)")) id = id[3..];
        else if (id.StartsWith('(')) return null;
        if (FlavoredItems.TryGetValue(id, out var flavored)) return flavored.Name;
        return Objects.TryGetValue(id, out var data) ? Text(data.DisplayName) : null;
    }

    /// <summary>접두사 없는 아이템 id의 한국어 설명. 재료 맛이 붙는 아이템은 재료를 채운다.</summary>
    public string ObjectDescription(string id)
    {
        var text = Objects.TryGetValue(id, out var data) ? Text(data.Description) : "";
        return FlavoredItems.TryGetValue(id, out var flavored) ? text.Replace("{0}", flavored.Ingredient) : text;
    }

    public string NpcName(string id) =>
        Characters.TryGetValue(id, out var data) ? Text(data.DisplayName) : String("Strings/NPCNames", id) ?? id;

    private Dictionary<string, string> LoadLocalized(string asset)
    {
        try { return content.Load<Dictionary<string, string>>(asset + ".ko-KR"); }
        catch (ContentLoadException) { return content.Load<Dictionary<string, string>>(asset); }
    }
}

static partial class Generators
{
    private static readonly string[] Seasons = { "spring", "summer", "fall", "winter" };

    /// <summary>장소 id로 이름 붙인 낚시 장소. 구역은 지도의 어느 부분인지 알려 준다(예: 숲의 강과 호수).</summary>
    private static readonly Dictionary<string, string> LocationNames = new()
    {
        ["Town"] = "펠리컨 마을",
        ["Beach"] = "펠리컨 해변",
        ["Mountain"] = "산악 호수",
        ["Forest"] = "잉걸불 수액 숲",
        ["Sewer"] = "하수도",
        ["BugLand"] = "돌연변이 벌레 소굴",
        ["Desert"] = "칼리코 사막",
        ["Woods"] = "비밀의 숲",
        ["Railroad"] = "철로",
        ["WitchSwamp"] = "마녀의 늪",
        ["Backwoods"] = "오솔길",
        ["Submarine"] = "야시장 잠수함",
        ["IslandSouth"] = "진저 섬 남쪽",
        ["IslandSouthEast"] = "진저 섬 남동쪽",
        ["IslandSouthEastCave"] = "해적의 만",
        ["IslandWest"] = "진저 섬 서쪽",
        ["IslandNorth"] = "진저 섬 북쪽",
        ["Caldera"] = "화산 칼데라",
        ["UndergroundMine"] = "광산",
        ["Mine"] = "광산",
        ["SkullCave"] = "해골 동굴",
        ["Farm"] = "농장",
        ["BusStop"] = "버스 정류장",
        ["Tunnel"] = "터널",
        ["ArchaeologyHouse"] = "박물관",
        ["IslandEast"] = "진저 섬 동쪽",
        ["IslandNorthCave1"] = "진저 섬 북쪽 동굴",
        ["IslandWestCave1"] = "진저 섬 서쪽 동굴",
        ["VolcanoDungeon"] = "화산 던전",
    };

    private static readonly Dictionary<string, string> AreaNames = new()
    {
        ["Forest/River"] = "강",
        ["Forest/Lake"] = "연못",
        ["IslandWest/Ocean"] = "바다",
        ["IslandWest/Freshwater"] = "민물",
        ["Desert/TopPond"] = "위쪽 연못",
    };

    /// <summary>플레이어에게 물고기를 보여 주지 않는 장소(미니게임, 농장 종류, 별칭).</summary>
    private static readonly HashSet<string> IgnoredLocations = new()
    {
        "Default", "Temp", "fishingGame", "DesertFestival", "BeachNightMarket", "BoatTunnel", "IslandFarmCave",
    };

    /// <summary>Data/Locations가 아니라 게임 코드에서 나오는 물고기.</summary>
    private static readonly Dictionary<string, string[]> FishNotes = new()
    {
        ["156"] = new[] { "광산 20층·60층 웅덩이", "광산의 유령에게서 떨어지기도 함" },
        ["158"] = new[] { "광산 20층 웅덩이" },
        ["161"] = new[] { "광산 60층 웅덩이" },
        ["162"] = new[] { "광산 100층 용암" },
        ["159"] = new[] { "펠리컨 해변 동쪽 끝 부두 (낚시 레벨 5 이상)" },
        ["160"] = new[] { "펠리컨 마을 북쪽 다리 아래 강 (낚시 레벨 3 이상)" },
        ["163"] = new[] { "산악 호수 통나무 근처 (낚시 레벨 10 이상, 비 오는 날)" },
        ["775"] = new[] { "잉걸불 수액 숲 남쪽 폭포 아래 (낚시 레벨 6 이상)" },
        ["682"] = new[] { "하수도 (크로버스에게 녹슨 열쇠 필요)" },
        ["798"] = DeepSeaNotes,
        ["799"] = DeepSeaNotes,
        ["800"] = DeepSeaNotes,
        ["718"] = new[] { "펠리컨 해변에서 줍기 (사계절, 드묾)" },
        ["719"] = new[] { "펠리컨 해변에서 줍기 (사계절)" },
        ["723"] = new[] { "펠리컨 해변에서 줍기 (사계절)" },
        ["898"] = new[] { "'확장된 가족' 퀘스트 기간에만 잡힘" },
        ["899"] = new[] { "'확장된 가족' 퀘스트 기간에만 잡힘" },
        ["900"] = new[] { "'확장된 가족' 퀘스트 기간에만 잡힘" },
        ["901"] = new[] { "'확장된 가족' 퀘스트 기간에만 잡힘" },
        ["902"] = new[] { "'확장된 가족' 퀘스트 기간에만 잡힘" },
    };

    private static string[] DeepSeaNotes => new[] { "겨울 15~17일 야시장의 심해 잠수함", "펠리컨 해변에서는 마법 미끼가 필요함" };

    private static string[] BoneNotes => new[] { "뼈 노드 (진저 섬·화산 던전)", "낚시 보물 상자" };

    /// <summary>데이터가 아니라 게임 코드에서 나오는 박물관 아이템(채광, 낚시 보물 상자).</summary>
    private static readonly Dictionary<string, string[]> MuseumNotes = new()
    {
        ["60"] = new[] { "광산 보석 노드 (40층 이상)" },
        ["62"] = new[] { "광산 보석 노드 (40층 이상)" },
        ["64"] = new[] { "광산 보석 노드 (80층 이상)" },
        ["66"] = new[] { "광산 보석 노드 (1층 이상)" },
        ["68"] = new[] { "광산 보석 노드 (1층 이상)" },
        ["70"] = new[] { "광산 보석 노드 (40층 이상)" },
        ["72"] = new[] { "광산 다이아몬드 노드 (50층 이상)·해골 동굴" },
        ["74"] = new[] { "광산·해골 동굴의 희귀 드롭", "오색 슬라임·보물 상자" },
        ["80"] = new[] { "광산 바닥에서 줍기 (1~39층)" },
        ["82"] = new[] { "광산 바닥에서 줍기 (80~119층)" },
        ["84"] = new[] { "광산 바닥에서 줍기 (40~79층)" },
        ["86"] = new[] { "광산 바닥에서 줍기 (1~39층)" },
        ["580"] = BoneNotes,
        ["581"] = BoneNotes,
        ["582"] = BoneNotes,
        ["583"] = BoneNotes,
        ["584"] = BoneNotes,
        ["585"] = BoneNotes,
        ["96"] = new[] { "광산 1~39층 몬스터" },
        ["97"] = new[] { "광산 40~79층 몬스터" },
        ["98"] = new[] { "광산 80~119층 몬스터" },
        ["99"] = new[] { "광산 몬스터 (희귀)" },
    };

    private static readonly Dictionary<string, string> ShopNames = new()
    {
        ["Saloon"] = "스타드롭 주점",
        ["SeedShop"] = "피에르네 잡화점",
        ["Joja"] = "조자마트",
        ["ResortBar"] = "진저 섬 리조트 바",
        ["IslandTrade"] = "진저 섬 상인",
        ["VolcanoShop"] = "화산 드워프",
        ["ShadowShop"] = "크로버스",
        ["QiGemShop"] = "Qi의 보석 상점",
        ["DesertTrade"] = "사막 상인",
        ["Dwarf"] = "드워프",
        ["FishShop"] = "윌리의 생선 가게",
        ["Traveler"] = "떠돌이 상인",
    };

    private static readonly Dictionary<string, string> SkillNames = new()
    {
        ["Farming"] = "농사", ["Fishing"] = "낚시", ["Foraging"] = "채집",
        ["Mining"] = "채광", ["Combat"] = "전투", ["Luck"] = "행운",
    };

    private static readonly Dictionary<string, string> CategoryNames = new()
    {
        ["-4"] = "아무 물고기", ["-5"] = "아무 달걀", ["-6"] = "아무 우유", ["-777"] = "아무 야생 씨앗",
    };

    public static JsonObject Fish(Game game, List<string> ids)
    {
        // 물고기 id별로 나오는 장소: 장소 이름 -> 계절(null = 물고기 데이터를 따른다).
        // 물고기 데이터를 무시하는 곳(전설 물고기)은 자체 계절을 주고, 그것이 물고기의 계절을 대신한다.
        var spawns = new Dictionary<string, Dictionary<string, HashSet<string>?>>();
        var overrides = new HashSet<(string id, string place)>();
        var islandPlaces = new HashSet<string>();
        // Data/Fish의 시간과 날씨를 무시하는 곳에서 나오는 물고기: id -> 그곳에 비가 필요한지.
        var legendaryRain = new Dictionary<string, bool>();
        foreach (var (locationId, location) in game.Locations)
        {
            if (IgnoredLocations.Contains(locationId) || locationId.StartsWith("Farm_") || location.Fish == null) continue;
            foreach (var spawn in location.Fish)
            {
                if (spawn.Condition?.Contains("LEGENDARY_FAMILY") == true && !spawn.Condition.StartsWith('!')) continue;
                var itemIds = spawn.RandomItemId ?? new List<string> { spawn.ItemId };
                foreach (var itemId in itemIds.Where(i => i != null && i.StartsWith("(O)")))
                {
                    var id = itemId[3..];
                    var place = LocationName(game, locationId, location, spawn.FishAreaId);
                    var seasons = SpawnSeasons(spawn);
                    if (spawn.IgnoreFishDataRequirements && seasons != null)
                    {
                        overrides.Add((id, place));
                        legendaryRain[id] = spawn.Condition?.Contains("WEATHER Here Rain") == true;
                    }
                    if (locationId.StartsWith("Island") || locationId == "Caldera") islandPlaces.Add(place);
                    var byPlace = spawns.TryGetValue(id, out var p) ? p : spawns[id] = new();
                    if (!byPlace.TryGetValue(place, out var existing)) byPlace[place] = seasons;
                    else if (existing != null) { if (seasons == null) byPlace[place] = null; else existing.UnionWith(seasons); }
                }
            }
        }

        var result = new JsonObject();
        foreach (var id in ids)
        {
            var entry = Base(game, id);
            entry["price"] = game.Objects[id].Price;
            var fields = game.Fish.TryGetValue(id, out var raw) ? raw.Split('/') : System.Array.Empty<string>();
            string[]? fishSeasons = null;
            if (fields.Length > 1 && fields[1] == "trap")
            {
                entry["crabPot"] = fields[4] == "ocean" ? "ocean" : "freshwater";
            }
            else if (fields.Length > 7)
            {
                entry["difficulty"] = int.Parse(fields[1]);
                entry["times"] = new JsonArray(TimeRanges(fields[5]).Select(t => (JsonNode)t).ToArray());
                fishSeasons = fields[6].Split(' ', StringSplitOptions.RemoveEmptyEntries);
                entry["seasons"] = Array(fishSeasons);
                entry["weather"] = fields[7] switch { "sunny" => "sunny", "rainy" => "rainy", _ => "any" };
                if (fields.Length > 12 && int.TryParse(fields[12], out var level) && level > 0) entry["minFishingLevel"] = level;
                if (legendaryRain.TryGetValue(id, out var rain))
                {
                    entry.Remove("times");
                    entry["weather"] = rain ? "rainy" : "any";
                }
            }

            var locations = new JsonArray();
            if (spawns.TryGetValue(id, out var places))
                foreach (var (place, seasons) in places)
                {
                    // 장소의 계절로 물고기의 계절을 좁힌다. 물고기에 계절이 없으면(전설 물고기) 장소의 계절을 쓴다.
                    var effective = seasons == null ? fishSeasons
                        : fishSeasons == null || overrides.Contains((id, place)) ? seasons.ToArray()
                        : fishSeasons.Where(seasons.Contains).ToArray();
                    if (effective is { Length: 0 }) continue;
                    var location = new JsonObject { ["name"] = place };
                    if (islandPlaces.Contains(place))
                    {
                        // 진저섬은 늘 여름이라, 그곳에 있는 물고기는 일 년 내내 있다.
                        if (effective != null && !effective.Contains("summer")) continue;
                    }
                    else if (effective != null && effective.Length < 4) location["seasons"] = Array(Seasons.Where(effective.Contains));
                    locations.Add(location);
                }
            entry["locations"] = locations;
            var valley = locations.Where(l => !islandPlaces.Contains((string)l!["name"]!)).ToList();
            if (valley.Count > 0 && fishSeasons != null)
            {
                // 마을에서 물고기가 잡히는 계절은 그곳의 어느 장소에서든 나오는 계절이다.
                var caught = valley.SelectMany(l => l!["seasons"]?.AsArray().Select(s => (string)s!) ?? Seasons).ToHashSet();
                entry["seasons"] = Array(Seasons.Where(caught.Contains));
            }
            if (FishNotes.TryGetValue(id, out var notes)) entry["notes"] = Array(notes);
            result[id] = entry;
        }
        return result;
    }

    public static JsonObject Museum(Game game, List<string> ids)
    {
        var sources = ids.ToDictionary(id => id, _ => new JsonArray());

        foreach (var id in ids)
            if (game.Objects[id].ArtifactSpotChances is { } spots)
                foreach (var (location, chance) in spots.OrderByDescending(s => s.Value))
                    sources[id].Add(Source("artifactSpot", LocationName(game, location, null, null), chance));

        // 지오드, 유물 보관함, 황금 코코넛.
        foreach (var (containerId, container) in game.Objects)
        {
            if (container.GeodeDrops == null) continue;
            var containerName = game.Text(container.DisplayName);
            var dropped = container.GeodeDrops
                .SelectMany(d => d.RandomItemId ?? new List<string> { d.ItemId })
                .Where(i => i != null).Select(i => i.StartsWith("(O)") ? i[3..] : i).Distinct();
            foreach (var id in dropped)
                if (sources.TryGetValue(id, out var list)) list.Add(Source("geode", containerName, null));
        }

        foreach (var (monster, raw) in game.Monsters)
        {
            var fields = raw.Split('/');
            var drops = fields[6].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var name = fields.Length > 14 && fields[14].Length > 0 ? fields[14] : monster;
            if (name.All(char.IsAscii)) continue; // 번역되지 않은 변종(예: "Wilderness Golem")은 번역된 몬스터와 겹친다
            for (var i = 0; i + 1 < drops.Length; i += 2)
                if (sources.TryGetValue(drops[i], out var list) && !list.Any(s => (string?)s!["label"] == name))
                    list.Add(Source("monster", name, double.Parse(drops[i + 1], System.Globalization.CultureInfo.InvariantCulture)));
        }

        var result = new JsonObject();
        foreach (var id in ids)
        {
            var entry = Base(game, id);
            entry["sources"] = sources[id];
            if (MuseumNotes.TryGetValue(id, out var notes)) entry["notes"] = Array(notes);
            result[id] = entry;
        }
        return result;
    }

    public static JsonObject Cooking(Game game, List<string> ids)
    {
        var byYield = game.CookingRecipes.ToDictionary(r => r.Value.Split('/')[2].Split(' ')[0], r => (name: r.Key, fields: r.Value.Split('/')));

        var tv = new Dictionary<string, List<int>>();
        foreach (var (week, raw) in game.CookingChannel)
        {
            var recipe = raw.Split('/')[0];
            (tv.TryGetValue(recipe, out var weeks) ? weeks : tv[recipe] = new()).Add(int.Parse(week));
        }

        var shops = new Dictionary<string, List<(string shop, int price)>>();
        foreach (var (shopId, shop) in game.Shops)
            foreach (var item in shop.Items ?? new())
                if (item.IsRecipe && item.ItemId?.StartsWith("(O)") == true && ShopNames.ContainsKey(shopId))
                {
                    var id = item.ItemId[3..];
                    (shops.TryGetValue(id, out var list) ? list : shops[id] = new()).Add((shopId, item.Price));
                }

        var result = new JsonObject();
        foreach (var id in ids)
        {
            var entry = Base(game, id);
            var (recipeName, fields) = byYield[id];

            var ingredients = new JsonArray();
            var parts = fields[0].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            for (var i = 0; i + 1 < parts.Length; i += 2)
                ingredients.Add(new JsonObject
                {
                    ["id"] = parts[i],
                    ["name"] = CategoryNames.TryGetValue(parts[i], out var category) ? category : game.ItemName(parts[i]) ?? parts[i],
                    ["count"] = int.Parse(parts[i + 1]),
                });
            entry["ingredients"] = ingredients;

            var sources = new JsonArray();
            var unlock = fields.Length > 3 ? fields[3].Split(' ', StringSplitOptions.RemoveEmptyEntries) : System.Array.Empty<string>();
            switch (unlock.FirstOrDefault())
            {
                case "default":
                    sources.Add(Source("default", "처음부터 알고 있음", null));
                    break;
                case "f" when unlock.Length >= 3:
                    sources.Add(Source("friendship", $"{game.NpcName(unlock[1])} 하트 {unlock[2]}개 (편지)", null));
                    break;
                case "s" when unlock.Length >= 3:
                    sources.Add(Source("skill", $"{SkillNames.GetValueOrDefault(unlock[1], unlock[1])} 레벨 {unlock[2]}", null));
                    break;
            }
            if (tv.TryGetValue(recipeName, out var weeks))
                foreach (var week in weeks.OrderBy(w => w))
                    sources.Add(Source("tv", $"요리 채널 '여왕의 소스' {TvDate(week)}", null));
            if (shops.TryGetValue(id, out var sold))
                foreach (var (shop, price) in sold)
                    sources.Add(Source("shop", price > 0 ? $"{ShopNames[shop]} ({price:N0}골드)" : ShopNames[shop], null));
            entry["sources"] = sources;
            result[id] = entry;
        }
        return result;
    }

    public static JsonObject Villagers(Game game, List<string> ids)
    {
        var universalLoves = Gifts(game, game.GiftTastes["Universal_Love"]);
        var result = new JsonObject();
        foreach (var id in ids)
        {
            var data = game.Characters[id];
            var entry = new JsonObject { ["nameKo"] = game.Text(data.DisplayName) };
            if (data.BirthSeason is { } season && data.BirthDay > 0)
                entry["birthday"] = new JsonObject { ["season"] = Seasons[(int)season], ["day"] = data.BirthDay };
            if (game.GiftTastes.TryGetValue(id, out var tastes))
            {
                var loves = Gifts(game, tastes.Split('/')[1]);
                entry["loves"] = Array(loves);
                entry["likes"] = Array(Gifts(game, tastes.Split('/')[3]));
                entry["hates"] = Array(Gifts(game, tastes.Split('/')[7]));
            }
            entry["universalLoves"] = Array(universalLoves);
            result[id] = entry;
        }
        return result;
    }

    /// <summary>게임 자체의 규칙에 따라 출하 도감에 들어가는 아이템.</summary>
    public static IEnumerable<JsonObject> ShippingList(Game game)
    {
        StardewValley.Game1.objectData = game.Objects; // isPotentialBasicShipped가 읽는다
        return game.Objects
            .Where(o => StardewValley.Object.isPotentialBasicShipped(o.Key, o.Value.Category, o.Value.Type))
            .OrderBy(o => int.TryParse(o.Key, out var n) ? n : int.MaxValue).ThenBy(o => o.Key, StringComparer.Ordinal)
            .Select(o => new JsonObject { ["id"] = o.Key, ["name"] = o.Value.Name });
    }

    public static JsonObject Shipping(Game game, List<string> ids)
    {
        var result = new JsonObject();
        foreach (var id in ids)
        {
            var entry = Base(game, id);
            if (game.Objects[id].Price > 0) entry["price"] = game.Objects[id].Price;
            result[id] = entry;
        }
        return result;
    }

    /// <summary>세이브가 쓰는 이름별 제작 레시피. 결혼반지는 완벽 달성에 세지 않는다.</summary>
    public static IEnumerable<JsonObject> CraftingList(Game game) =>
        game.CraftingRecipes.Keys.Where(k => k != "Wedding Ring")
            .Select(k => new JsonObject { ["id"] = k, ["name"] = k });

    public static JsonObject Crafting(Game game, List<string> ids)
    {
        // 상점에서 파는 레시피, 만들어지는 아이템의 접두사 있는 id별.
        var shops = new Dictionary<string, List<(string shop, int price)>>();
        foreach (var (shopId, shop) in game.Shops)
            foreach (var item in shop.Items ?? new())
                if (item.IsRecipe && item.ItemId != null && ShopNames.ContainsKey(shopId))
                    (shops.TryGetValue(item.ItemId, out var list) ? list : shops[item.ItemId] = new()).Add((shopId, item.Price));

        var result = new JsonObject();
        foreach (var id in ids)
        {
            var fields = game.CraftingRecipes[id].Split('/');
            var yield = fields[2].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var big = fields.Length > 3 && fields[3] == "true";
            var qualified = (big ? "(BC)" : "(O)") + yield[0];

            var entry = new JsonObject();
            string? name = null, description = null;
            if (big && game.BigCraftables.TryGetValue(yield[0], out var bc))
                (name, description) = (game.Text(bc.DisplayName), game.Text(bc.Description));
            else if (!big && game.Objects.TryGetValue(yield[0], out var obj))
                (name, description) = (game.Text(obj.DisplayName), game.Text(obj.Description));
            entry["nameKo"] = string.IsNullOrEmpty(name) ? id : name;
            if (!string.IsNullOrEmpty(description)) entry["description"] = description;
            if (yield.Length > 1 && int.TryParse(yield[1], out var count) && count > 1) entry["yield"] = count;

            var ingredients = new JsonArray();
            var parts = fields[0].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            for (var i = 0; i + 1 < parts.Length; i += 2)
                ingredients.Add(new JsonObject
                {
                    ["id"] = parts[i],
                    ["name"] = CategoryNames.TryGetValue(parts[i], out var category) ? category : game.ItemName(parts[i]) ?? parts[i],
                    ["count"] = int.Parse(parts[i + 1]),
                });
            entry["ingredients"] = ingredients;

            var sources = new JsonArray();
            var unlock = fields.Length > 4 ? fields[4].Split(' ', StringSplitOptions.RemoveEmptyEntries) : System.Array.Empty<string>();
            switch (unlock.FirstOrDefault())
            {
                case "default":
                    sources.Add(Source("default", "처음부터 알고 있음", null));
                    break;
                case "f" when unlock.Length >= 3:
                    sources.Add(Source("friendship", $"{game.NpcName(unlock[1])} 하트 {unlock[2]}개 (편지)", null));
                    break;
                case "s" when unlock.Length >= 3:
                    sources.Add(Source("skill", $"{SkillNames.GetValueOrDefault(unlock[1], unlock[1])} 레벨 {unlock[2]}", null));
                    break;
                case "l" when unlock.Length >= 2:
                    sources.Add(Source("skill", $"전체 레벨 {unlock[1]}", null));
                    break;
            }
            if (shops.TryGetValue(qualified, out var sold))
                foreach (var (shop, price) in sold)
                    sources.Add(Source("shop", price > 0 ? $"{ShopNames[shop]} ({price:N0}골드)" : ShopNames[shop], null));
            if (sources.Count == 0)
                sources.Add(Source("other", "이벤트·퀘스트 등으로 배움", null));
            entry["sources"] = sources;
            result[id] = entry;
        }
        return result;
    }

    /// <summary>모험가 길드의 몬스터 처치 목표.</summary>
    public static IEnumerable<JsonObject> MonsterGoalList(Game game) =>
        game.MonsterSlayerQuests.Select(q => new JsonObject
        {
            ["id"] = q.Key,
            ["name"] = q.Key,
            ["targets"] = Array(q.Value.Targets ?? new()),
            ["count"] = q.Value.Count,
        });

    public static JsonObject MonsterGoals(Game game, List<string> ids)
    {
        var result = new JsonObject();
        foreach (var id in ids)
        {
            var quest = game.MonsterSlayerQuests[id];
            var entry = new JsonObject
            {
                ["nameKo"] = game.Text(quest.DisplayName) is { Length: > 0 } name ? name : id,
                ["targetsKo"] = Array((quest.Targets ?? new()).Select(game.MonsterName).Distinct()),
            };
            if (quest.RewardItemId is { Length: > 0 } reward && game.ItemName(reward) is { Length: > 0 } rewardName)
                entry["reward"] = rewardName;
            result[id] = entry;
        }
        return result;
    }

    /// <summary>이익 계산기에 씨앗 가격을 보여 주는 상점, 서버가 쓰는 id별.</summary>
    private static readonly Dictionary<string, string> SeedShops = new()
    {
        ["SeedShop"] = "SeedShop", ["Joja"] = "Joja", ["Sandy"] = "Sandy", ["Festival_EggFestival_Pierre"] = "EggFestival",
    };

    /// <summary>
    /// 씨앗으로 심는 작물(Data/Crops)과 <see cref="SeedShops"/> 상점의 씨앗 가격. 화분에서만 자라거나 판매가가 없는 것
    /// (선인장, 섬유, 키 콩 등)과, 무작위 채집물로 자라는 야생 씨앗은 뺀다.
    /// </summary>
    public static IEnumerable<JsonObject> CropList(Game game)
    {
        var prices = new Dictionary<string, JsonObject>();
        foreach (var (shopId, shopKey) in SeedShops)
        {
            if (!game.Shops.TryGetValue(shopId, out var shop)) continue;
            foreach (var item in shop.Items ?? new())
            {
                if (item.ItemId?.StartsWith("(O)") != true || item.IsRecipe) continue;
                var id = item.ItemId[3..];
                if (!game.Crops.ContainsKey(id) || !game.Objects.TryGetValue(id, out var seed)) continue;
                var price = item.Price >= 0 ? item.Price : seed.Price * 2;
                price = ShopPrice(shop, item, price);
                var byShop = prices.TryGetValue(id, out var p) ? p : prices[id] = new JsonObject();
                if (!byShop.ContainsKey(shopKey) || (int)byShop[shopKey]! > price) byShop[shopKey] = price;
            }
        }

        foreach (var (seedId, crop) in game.Crops.OrderBy(c => c.Value.Seasons.Count == 0 ? 9 : (int)c.Value.Seasons.Min()))
        {
            var harvestId = crop.HarvestItemId?.StartsWith("(O)") == true ? crop.HarvestItemId[3..] : crop.HarvestItemId;
            if (harvestId == null || !game.Objects.TryGetValue(harvestId, out var harvest) || harvest.Price <= 1) continue;
            if (crop.Seasons.Count == 0 || seedId is "QiBean" or "802" || WildSeeds.ContainsKey(seedId)) continue; // 802: 선인장
            yield return new JsonObject
            {
                ["id"] = seedId,
                ["name"] = harvest.Name,
                ["harvestId"] = harvestId,
                ["seasons"] = Array(crop.Seasons.Select(s => Seasons[(int)s])),
                ["phaseDays"] = new JsonArray(crop.DaysInPhase.Select(d => (JsonNode)d).ToArray()),
                ["regrowDays"] = Math.Max(0, crop.RegrowDays),
                ["harvestMin"] = Math.Max(1, crop.HarvestMinStack),
                ["harvestMax"] = Math.Max(Math.Max(1, crop.HarvestMinStack), crop.HarvestMaxStack),
                ["extraHarvestChance"] = Math.Round(crop.ExtraHarvestChance, 4),
                ["price"] = harvest.Price,
                ["category"] = harvest.Category switch { -75 => "vegetable", -79 => "fruit", -80 => "flower", _ => "other" },
                ["trellis"] = crop.IsRaised,
                ["paddy"] = crop.IsPaddyCrop,
                ["seedPrices"] = prices.TryGetValue(seedId, out var p) ? p : new JsonObject(),
            };
        }
    }

    /// <summary>조자 회원권이 없는 사람에게 상점이 받는 아이템 가격.</summary>
    private static int ShopPrice(ShopData shop, ShopItemData item, int price)
    {
        var own = ApplyModifiers(price, item.PriceModifiers);
        return (int)(item.IgnoreShopPriceModifiers ? own : ApplyModifiers(own, shop.PriceModifiers));
    }

    /// <summary>조건이 없는 가격 변경(조건이 있는 것은 세이브에 따라 다르다)과 조자의 추가 요금을 적용한다.</summary>
    private static float ApplyModifiers(float value, List<QuantityModifier>? modifiers)
    {
        foreach (var modifier in modifiers ?? new())
        {
            if (!string.IsNullOrWhiteSpace(modifier.Condition) && modifier.Id != "NonMemberMarkup") continue;
            value = modifier.Modification switch
            {
                QuantityModifier.ModificationType.Add => value + modifier.Amount,
                QuantityModifier.ModificationType.Subtract => value - modifier.Amount,
                QuantityModifier.ModificationType.Multiply => value * modifier.Amount,
                QuantityModifier.ModificationType.Divide => value / modifier.Amount,
                QuantityModifier.ModificationType.Set => modifier.Amount,
                _ => value,
            };
        }
        return value;
    }

    public static JsonObject Crops(Game game, List<string> ids)
    {
        var result = new JsonObject();
        foreach (var id in ids)
        {
            var crop = game.Crops[id];
            var harvestId = crop.HarvestItemId.StartsWith("(O)") ? crop.HarvestItemId[3..] : crop.HarvestItemId;
            result[id] = new JsonObject
            {
                ["nameKo"] = game.ObjectName(harvestId) ?? harvestId,
                ["seedNameKo"] = game.ObjectName(id) ?? id,
            };
        }
        return result;
    }

    /// <summary>가격 검색에 쓰는, <see cref="ShopNames"/>에 없는 상점 id.</summary>
    private static readonly Dictionary<string, string> MoreShopNames = new()
    {
        ["Sandy"] = "오아시스",
        ["Carpenter"] = "로빈의 목공소",
        ["Blacksmith"] = "클린트의 대장간",
        ["AnimalShop"] = "마니의 목장",
        ["Hospital"] = "하비의 병원",
        ["AdventureShop"] = "모험가 길드",
        ["Casino"] = "카지노",
        ["IceCreamStand"] = "아이스크림 가판대",
        ["Raccoon"] = "너구리 가족",
        ["Bookseller"] = "책 판매상",
    };

    /// <summary>
    /// 이름이 있는 모든 아이템의 기본 판매가와 파는 상점(골드로 팔거나 다른 아이템과 교환). 날마다 물건이 바뀌는 상점은
    /// 오늘 파는 것이 아니라 팔 수 있는 것을 보여 준다.
    /// </summary>
    public static JsonObject Prices(Game game)
    {
        var shops = ShopOffers(game);
        var result = new JsonObject();
        foreach (var (id, obj) in game.Objects.OrderBy(o => o.Key, StringComparer.Ordinal))
        {
            var name = game.ObjectName(id) ?? "";
            if (name.Length == 0 || name.StartsWith("[") || obj.Price <= 0 && !shops.ContainsKey(id)) continue;
            var entry = new JsonObject { ["nameKo"] = name, ["name"] = obj.Name, ["price"] = obj.Price };
            if (CategoryLabels.TryGetValue(obj.Category, out var category)) entry["category"] = category;
            if (shops.TryGetValue(id, out var offers)) entry["shops"] = new JsonArray(offers.Select(o => (JsonNode)o).ToArray());
            result[id] = entry;
        }
        return result;
    }

    /// <summary>접두사 없는 id별로, 각 아이템을 파는 상점.</summary>
    private static Dictionary<string, List<JsonObject>> ShopOffers(Game game)
    {
        var shops = new Dictionary<string, List<JsonObject>>();
        foreach (var (shopId, shop) in game.Shops)
        {
            var shopName = ShopNames.TryGetValue(shopId, out var n) ? n
                : MoreShopNames.TryGetValue(shopId, out n) ? n
                : shopId.StartsWith("Festival_") ? "축제 상점" : null;
            if (shopName == null) continue;
            foreach (var item in shop.Items ?? new())
            {
                if (item.IsRecipe || item.ItemId == null || item.ItemId.StartsWith("(") && !item.ItemId.StartsWith("(O)")) continue;
                var id = item.ItemId.StartsWith("(O)") ? item.ItemId[3..] : item.ItemId;
                if (!game.Objects.TryGetValue(id, out var obj)) continue;
                var offer = new JsonObject { ["shop"] = shopName };
                if (item.Condition?.Contains("YEAR 2") == true) offer["fromYear"] = 2;
                if (!string.IsNullOrEmpty(item.TradeItemId))
                {
                    offer["trade"] = game.ItemName(item.TradeItemId) ?? item.TradeItemId;
                    offer["tradeCount"] = item.TradeItemAmount;
                }
                else
                {
                    var price = item.Price >= 0 ? item.Price : obj.Price * 2;
                    // 떠돌이 상인은 일부 가격을 무작위로 정한다. 그런 물건에는 가격이 없다.
                    if (item.PriceModifiers?.Any(m => m.RandomAmount is { Count: > 0 }) != true)
                        offer["price"] = ShopPrice(shop, item, price);
                }
                var list = shops.TryGetValue(id, out var l) ? l : shops[id] = new();
                if (!list.Any(o => o.ToJsonString() == offer.ToJsonString())) list.Add(offer);
            }
        }

        return shops;
    }

    private static readonly Dictionary<int, string> CategoryLabels = new()
    {
        [-75] = "채소", [-79] = "과일", [-80] = "꽃", [-81] = "채집물", [-4] = "물고기", [-23] = "조개류",
        [-5] = "달걀", [-6] = "우유", [-18] = "동물 생산품", [-26] = "장인 제품", [-27] = "시럽", [-7] = "요리",
        [-2] = "광물", [-12] = "광물", [-15] = "금속", [-16] = "자원", [-74] = "씨앗", [-19] = "비료", [-21] = "미끼",
        [-22] = "낚시 도구", [-28] = "몬스터 전리품", [-25] = "재료", [0] = "기타",
    };

    /// <summary>로빈이 짓는 농장 건물. 건물 뒤에 그 업그레이드가 이어지고, 비용과 무엇을 업그레이드하는지 담는다.</summary>
    public static IEnumerable<JsonObject> BuildingList(Game game) =>
        WithUpgrades(game, null).Select(b => new JsonObject
        {
            ["id"] = b.Key,
            ["name"] = b.Key,
            ["upgradeFrom"] = string.IsNullOrEmpty(b.Value.BuildingToUpgrade) ? null : b.Value.BuildingToUpgrade,
            ["price"] = b.Value.BuildCost,
            ["materials"] = new JsonArray((b.Value.BuildMaterials ?? new()).Select(m => (JsonNode)new JsonObject
            {
                ["id"] = m.ItemId.StartsWith("(O)") ? m.ItemId[3..] : m.ItemId,
                ["count"] = m.Amount,
            }).ToArray()),
        });

    private static IEnumerable<KeyValuePair<string, BuildingData>> WithUpgrades(Game game, string? from) =>
        game.FarmBuildings.Where(b => b.Value.Builder == "Robin" && (b.Value.BuildingToUpgrade is { Length: > 0 } upgraded ? upgraded : null) == from)
            .SelectMany(b => WithUpgrades(game, b.Key).Prepend(b));

    public static JsonObject Buildings(Game game, List<string> ids)
    {
        var result = new JsonObject();
        foreach (var id in ids)
        {
            var name = game.Text(game.FarmBuildings[id].Name);
            result[id] = new JsonObject { ["nameKo"] = name.Length > 0 ? name : id };
        }
        return result;
    }

    /// <summary>접두사 없는 id별 모든 아이템의 한국어 이름.</summary>
    public static JsonObject ItemNames(Game game)
    {
        var result = new JsonObject();
        foreach (var (id, _) in game.Objects.OrderBy(o => o.Key, StringComparer.Ordinal))
        {
            var name = game.ObjectName(id) ?? "";
            if (name.Length > 0 && !name.StartsWith("[")) result[id] = name;
        }
        return result;
    }

    /// <summary>세이브가 쓰는 영어 이름(꾸러미 정의의 첫 필드)별 한국어 꾸러미 이름.</summary>
    public static JsonObject BundleNames(Game game)
    {
        // 섞인 꾸러미의 이름은 Strings/BundleNames에, 기본 꾸러미의 이름은 Data/Bundles.ko-KR의 마지막 필드에 있다.
        var names = new Dictionary<string, string>(game.StringTable("Strings/BundleNames"));
        var english = game.Bundles(localized: false);
        var korean = game.Bundles(localized: true);
        foreach (var (key, definition) in english)
        {
            if (!korean.TryGetValue(key, out var localized)) continue;
            var name = definition.Split('/')[0];
            var display = localized.Split('/')[^1];
            if (display.Length > 0) names[name] = display;
        }
        var result = new JsonObject();
        foreach (var (name, display) in names.OrderBy(o => o.Key, StringComparer.Ordinal))
            result[name] = display;
        return result;
    }

    private static JsonObject Base(Game game, string id) => new()
    {
        ["nameKo"] = game.ObjectName(id),
        ["description"] = game.ObjectDescription(id),
    };

    private static JsonObject Source(string kind, string label, double? chance)
    {
        var source = new JsonObject { ["kind"] = kind, ["label"] = label };
        if (chance != null) source["chance"] = Math.Round(chance.Value, 4);
        return source;
    }

    private static JsonArray Array(IEnumerable<string> values) => new(values.Select(v => (JsonNode)v!).ToArray());

    /// <summary>한국어 이름으로 나타낸 선물 아이템. 분류와 컨텍스트 태그는 건너뛴다.</summary>
    private static List<string> Gifts(Game game, string items) =>
        items.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Select(game.ObjectName).Where(n => !string.IsNullOrEmpty(n)).Select(n => n!).Distinct().ToList();

    private static string LocationName(Game game, string id, LocationData? location, string? area)
    {
        var name = LocationNames.TryGetValue(id, out var known) ? known
            : game.Text(location?.DisplayName ?? (game.Locations.TryGetValue(id, out var l) ? l.DisplayName : null)) is { Length: > 0 } text ? text
            : id;
        return area != null && AreaNames.TryGetValue($"{id}/{area}", out var areaName) ? $"{name} ({areaName})" : name;
    }

    private static HashSet<string>? SpawnSeasons(SpawnFishData spawn)
    {
        if (spawn.Season is { } season) return new() { Seasons[(int)season] };
        var match = spawn.Condition == null ? null : Regex.Match(spawn.Condition, @"LOCATION_SEASON Here ((?:spring|summer|fall|winter| )+)");
        return match is { Success: true } ? match.Groups[1].Value.Split(' ', StringSplitOptions.RemoveEmptyEntries).ToHashSet() : null;
    }

    /// <summary>"600 1900 2100 2600" -> ["06:00–19:00", "21:00–02:00"].</summary>
    private static IEnumerable<string> TimeRanges(string raw)
    {
        var parts = raw.Split(' ', StringSplitOptions.RemoveEmptyEntries).Select(int.Parse).ToArray();
        for (var i = 0; i + 1 < parts.Length; i += 2)
            yield return $"{Clock(parts[i])}–{Clock(parts[i + 1])}";
    }

    private static string Clock(int time) => $"{time / 100 % 24:00}:{time % 100:00}";

    /// <summary>요리의 여왕은 1~2년차 일요일마다 N번째 주의 레시피를 방송하고(1~16주, 그다음 17~32주) 그 뒤로 되풀이한다.</summary>
    private static string TvDate(int week)
    {
        var index = (week - 1) % 16;
        var season = new[] { "봄", "여름", "가을", "겨울" }[index / 4];
        return $"{(week <= 16 ? 1 : 2)}년 {season} {(index % 4 + 1) * 7}일";
    }
}
