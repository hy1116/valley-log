using System.Globalization;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using StardewValley.GameData.Bundles;
using StardewValley.GameData.FarmAnimals;
using StardewValley.GameData.FruitTrees;
using StardewValley.GameData.Machines;
using StardewValley.GameData.WildTrees;

/// <summary>
/// How to obtain what community center bundles ask for (standard and remixed), other than fish, dishes and museum
/// items: those have their own details.
/// </summary>
static partial class Generators
{
    private const int MaxMonsters = 6;

    /// <summary>Bundle entries that take any item of a category.</summary>
    private static readonly Dictionary<string, (string Name, string Description, string[] Items)> BundleCategories = new()
    {
        ["-5"] = ("아무 달걀", "어떤 달걀이든 넣을 수 있어요.", new[] { "176", "174", "180", "182", "442", "305" }),
        ["-6"] = ("아무 우유", "어떤 우유든 넣을 수 있어요.", new[] { "184", "186", "436", "438" }),
    };

    /// <summary>Forage grown from each season's wild seeds; Data/Crops only names one of them.</summary>
    private static readonly Dictionary<string, (string Season, string[] Items)> WildSeeds = new()
    {
        ["495"] = ("spring", new[] { "16", "18", "20", "22" }),
        ["496"] = ("summer", new[] { "396", "398", "402" }),
        ["497"] = ("fall", new[] { "404", "406", "408", "410" }),
        ["498"] = ("winter", new[] { "412", "414", "416", "418" }),
    };

    private static readonly Dictionary<string, string> TappedTrees = new()
    {
        ["1"] = "참나무", ["2"] = "단풍나무", ["3"] = "소나무", ["7"] = "버섯나무", ["8"] = "마호가니 나무",
    };

    private static readonly string[] BatCaveFruit = { "296", "396", "406", "410", "613", "634", "635", "636", "637", "638" };

    /// <summary>Sources the game decides in code rather than data.</summary>
    private static readonly Dictionary<string, (string Label, string[]? Seasons)[]> BundleNotes = new()
    {
        ["388"] = new (string, string[]?)[] { ("나무 베기", null) },
        ["390"] = new (string, string[]?)[] { ("농장·광산의 돌 캐기", null) },
        ["709"] = new (string, string[]?)[] { ("비밀의 숲·농장의 큰 그루터기 (구리 도끼 이상)", null), ("큰 통나무 (강철 도끼 이상)", null), ("마호가니 나무 베기", null) },
        ["771"] = new (string, string[]?)[] { ("잡초 베기", null) },
        ["92"] = new (string, string[]?)[] { ("나무 베기", null) },
        ["309"] = new (string, string[]?)[] { ("참나무를 흔들거나 베기", null) },
        ["310"] = new (string, string[]?)[] { ("단풍나무를 흔들거나 베기", null) },
        ["Moss"] = new (string, string[]?)[] { ("녹색 비가 온 날 생기는 이끼 낀 나무 베기", new[] { "summer" }) },
        ["386"] = new (string, string[]?)[] { ("해골 동굴·화산 던전의 이리듐 노드", null) },
        ["536"] = new (string, string[]?)[] { ("광산 40~79층의 돌 캐기", null) },
        ["881"] = new (string, string[]?)[] { ("진저 섬의 뼈 노드", null) },
        ["78"] = new (string, string[]?)[] { ("광산에서 괭이로 땅 파기", null), ("광산의 상자·나무통 부수기", null) },
        ["420"] = new (string, string[]?)[] { ("광산 바닥에서 줍기", null) },
        ["422"] = new (string, string[]?)[] { ("광산 깊은 층(81층 이상) 바닥에서 줍기", null) },
        ["296"] = new (string, string[]?)[] { ("덤불 흔들기 (봄 15~18일)", new[] { "spring" }) },
        ["410"] = new (string, string[]?)[] { ("덤불 흔들기 (가을 8~11일)", new[] { "fall" }) },
        ["399"] = new (string, string[]?)[] { ("잉걸불 수액 숲 남쪽 (하수도 입구 근처)", new[] { "spring" }) },
        ["397"] = new (string, string[]?)[] { ("펠리컨 해변 동쪽 조수 웅덩이 (나무 300개로 다리 수리)", null) },
        ["88"] = new (string, string[]?)[] { ("진저 섬의 야자나무", null) },
        ["157"] = new (string, string[]?)[] { ("광산·하수도·마녀의 늪·돌연변이 벌레 소굴에서 낚시", null) },
        ["340"] = new (string, string[]?)[] { ("양봉장에서 약 4일마다 (겨울에는 쉼)", new[] { "spring", "summer", "fall" }) },
        ["344"] = new (string, string[]?)[] { ("절임통에 과일 넣기 (약 3일)", null) },
        ["348"] = new (string, string[]?)[] { ("술통에 과일 넣기 (약 7일)", null) },
        ["350"] = new (string, string[]?)[] { ("술통에 채소 넣기 (약 4일)", null) },
        ["447"] = new (string, string[]?)[] { ("절임통에 알 넣기 (철갑상어 알은 캐비어가 됨)", null) },
        ["812"] = new (string, string[]?)[] { ("양어장에서 물고기 기르기", null) },
        ["814"] = new (string, string[]?)[] { ("양어장에서 오징어 기르기", null) },
        ["246"] = new (string, string[]?)[] { ("제분기에 밀 넣기 (다음 날)", null) },
        ["178"] = new (string, string[]?)[] { ("사일로를 짓고 낫으로 풀 베기", null), ("밀 수확 때 가끔 나옴", null) },
        ["787"] = new (string, string[]?)[] { ("폭풍우 치는 날 피뢰침에 번개가 떨어지면 다음 날", null), ("태양광 패널에서 맑은 날 7일마다", null) },
        ["MysteryBox"] = new (string, string[]?)[] { ("돌 캐기·나무 베기·낚시·몬스터 처치 때 드물게 나옴", null) },
        ["PrizeTicket"] = new (string, string[]?)[] { ("마을 게시판 의뢰와 특별 주문 보상", null) },
        ["Carrot"] = new (string, string[]?)[] { ("씨앗은 봄의 씨앗 발굴 지점에서 땅 파기", new[] { "spring" }) },
        ["SummerSquash"] = new (string, string[]?)[] { ("씨앗은 여름의 씨앗 발굴 지점에서 땅 파기", new[] { "summer" }) },
        ["Broccoli"] = new (string, string[]?)[] { ("씨앗은 가을의 씨앗 발굴 지점에서 땅 파기", new[] { "fall" }) },
        ["Powdermelon"] = new (string, string[]?)[] { ("씨앗은 겨울의 씨앗 발굴 지점에서 땅 파기", new[] { "winter" }) },
        ["454"] = new (string, string[]?)[] { ("유물 '고대 씨앗'을 박물관에 기증하면 심을 수 있는 씨앗을 받음", null) },
    };

    /// <summary>Object ids bundles can ask for, plus the categories above.</summary>
    public static List<string> BundleItemIds(Game game)
    {
        var ids = new SortedSet<string>(BundleCategories.Keys, StringComparer.Ordinal);
        foreach (var definition in game.Bundles(localized: false).Values)
        {
            var parts = definition.Split('/')[2].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            for (var i = 0; i + 2 < parts.Length; i += 3) ids.Add(parts[i]);
        }

        // Remixed bundles name their items: "2 GQ Parsnip", or "[1 Egg|1 Milk]" for a random one.
        var byName = new Dictionary<string, string>();
        foreach (var (id, data) in game.Objects)
            if (data.Category != -999) byName.TryAdd(data.Name, id); // -999: litter, e.g. stones named like the item
        foreach (var area in game.Load<List<RandomBundleData>>("Data/RandomBundles"))
            foreach (var bundle in (area.BundleSets ?? new()).SelectMany(s => s.Bundles).Concat(area.Bundles ?? new()))
                foreach (var entry in bundle.Items.Split(',', '|'))
                {
                    var name = Regex.Replace(entry.Trim(' ', '[', ']'), @"^\d+ +((SQ|GQ|IQ) +)?", "");
                    if (name is "EggCategory" or "MilkCategory") continue;
                    if (game.Objects.ContainsKey(name)) ids.Add(name);
                    else if (byName.TryGetValue(name, out var id)) ids.Add(id);
                    else if (name == "Battery") ids.Add("787");
                    else Console.WriteLine($"Unknown bundle item: {entry}");
                }
        ids.Remove("-1"); // gold
        return ids.ToList();
    }

    public static JsonObject BundleItems(Game game, List<string> ids)
    {
        var sources = ids.ToDictionary(id => id, _ => new List<JsonObject>());

        void Add(string? itemId, string kind, string label, IEnumerable<string>? seasons = null, double? chance = null)
        {
            if (itemId == null || !sources.TryGetValue(itemId.Replace("(O)", ""), out var list)) return;
            if (list.Any(s => (string)s["kind"]! == kind && (string)s["label"]! == label)) return;
            var source = Source(kind, label, chance);
            var ordered = seasons == null ? null : Seasons.Where(seasons.Contains).ToList();
            if (ordered is { Count: > 0 and < 4 }) source["seasons"] = Array(ordered);
            list.Add(source);
        }

        foreach (var (seedId, crop) in game.Crops)
        {
            if (WildSeeds.ContainsKey(seedId)) continue;
            var label = $"{game.ObjectName(seedId)} · {crop.DaysInPhase.Sum()}일"
                + (crop.RegrowDays > 0 ? $", 이후 {crop.RegrowDays}일마다" : "")
                + (seedId == "802" ? " (실내 화분에서만)" : "");
            Add(crop.HarvestItemId, "crop", label, crop.Seasons.Select(s => Seasons[(int)s]));
        }
        foreach (var (seedId, (season, items)) in WildSeeds)
            foreach (var id in items)
                Add(id, "crop", $"{game.ObjectName(seedId)} 심기", new[] { season });

        // Where each forage spawns, with every season it does there.
        var forage = new Dictionary<(string Id, string Place), HashSet<string>>();
        foreach (var (locationId, location) in game.Locations)
            foreach (var spawn in location.Forage ?? new())
                foreach (var itemId in spawn.RandomItemId ?? new List<string> { spawn.ItemId })
                {
                    if (itemId == null) continue;
                    var key = (itemId.Replace("(O)", ""), LocationName(game, locationId, location, null));
                    if (!forage.TryGetValue(key, out var seasons)) forage[key] = seasons = new();
                    seasons.UnionWith(spawn.Season is { } season ? new[] { Seasons[(int)season] } : ConditionSeasons(spawn.Condition) is { } some ? some : (IEnumerable<string>)Seasons);
                }
        foreach (var ((id, place), seasons) in forage) Add(id, "forage", place, seasons);

        foreach (var (locationId, location) in game.Locations)
            foreach (var spot in location.ArtifactSpots ?? new())
                if (spot.ItemId != "(O)390")
                    Add(spot.ItemId, "artifactSpot", locationId == "Default" ? "야외의 유물 발굴 지점" : LocationName(game, locationId, location, null),
                        ConditionSeasons(spot.Condition));

        foreach (var (saplingId, tree) in game.Load<Dictionary<string, FruitTreeData>>("Data/FruitTrees"))
            foreach (var fruit in tree.Fruit)
                Add(fruit.ItemId, "tree", $"{game.ObjectName(saplingId)} 심기 (28일 뒤부터 매일)", tree.Seasons.Select(s => Seasons[(int)s]));
        foreach (var id in BatCaveFruit) Add(id, "other", "농장 동굴 (과일박쥐를 골랐을 때)");

        foreach (var (treeId, tree) in game.Load<Dictionary<string, WildTreeData>>("Data/WildTrees"))
            if (TappedTrees.TryGetValue(treeId, out var treeName))
                foreach (var tap in tree.TapItems ?? new())
                    Add(tap.ItemId, "tap", treeId == "7" ? $"{treeName}에 수액 채취기 설치" : $"{treeName}에 수액 채취기 설치 (약 {tap.DaysUntilReady}일마다)");

        foreach (var animal in game.Load<Dictionary<string, FarmAnimalData>>("Data/FarmAnimals").Values)
        {
            var name = game.Text(animal.ShopDisplayName ?? animal.DisplayName);
            // Pigs do not go out to dig in winter.
            var seasons = animal.HarvestType == FarmAnimalHarvestType.DigUp ? new[] { "spring", "summer", "fall" } : null;
            foreach (var produce in animal.ProduceItemIds ?? new()) Add(produce.ItemId, "animal", name, seasons);
            foreach (var produce in animal.DeluxeProduceItemIds ?? new()) Add(produce.ItemId, "animal", $"{name} (친해지면)", seasons);
        }

        foreach (var (machineId, machine) in game.Load<Dictionary<string, MachineData>>("Data/Machines"))
        {
            // Inputs per output and time, so that "milk" and "large milk" share a line.
            var made = new Dictionary<(string Id, string Time), List<string>>();
            foreach (var rule in machine.OutputRules ?? new())
                foreach (var output in rule.OutputItem ?? new())
                {
                    if (output.ItemId == null || !sources.ContainsKey(output.ItemId.Replace("(O)", ""))) continue;
                    var triggers = (rule.Triggers ?? new()).Where(t => t.Condition?.Contains("RANDOM") != true).ToList();
                    if (triggers.Count == 0) continue;
                    var inputs = triggers.Where(t => t.RequiredItemId != null)
                        .Select(t => (t.RequiredTags?.Contains("preserve_sheet_index_698") == true ? "철갑상어 " : "")
                            + game.ItemName(t.RequiredItemId) + (t.RequiredCount > 1 ? $" {t.RequiredCount}개" : ""));
                    var time = triggers.Any(t => t.Trigger.HasFlag(MachineOutputTrigger.DayUpdate)) ? "매일 확률로" : Duration(rule.MinutesUntilReady);
                    var key = (output.ItemId, time);
                    (made.TryGetValue(key, out var list) ? list : made[key] = new()).AddRange(inputs);
                }
            var name = game.ItemName(machineId);
            foreach (var ((id, time), inputs) in made)
                Add(id, "machine", inputs.Count > 0 ? $"{name}: {string.Join(" 또는 ", inputs.Distinct())} ({time})" : $"{name} ({time})");
        }

        foreach (var recipe in game.CraftingRecipes.Values.Select(r => r.Split('/')))
        {
            if (recipe.Length > 3 && recipe[3] == "true") continue;
            var parts = recipe[0].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var ingredients = parts.Chunk(2).Where(p => p.Length == 2)
                .Select(p => $"{CategoryNames.GetValueOrDefault(p[0]) ?? game.ObjectName(p[0]) ?? p[0]} {p[1]}개");
            Add(recipe[2].Split(' ')[0], "craft", string.Join(" + ", ingredients));
        }

        foreach (var id in ids)
            foreach (var (label, seasons) in BundleNotes.GetValueOrDefault(id) ?? System.Array.Empty<(string, string[]?)>())
                Add(id, "other", label, seasons);

        var drops = new List<(string Id, string Monster, double Chance)>();
        foreach (var (monster, raw) in game.Monsters)
        {
            var fields = raw.Split('/');
            var name = game.MonsterName(monster);
            if (name.All(char.IsAscii)) continue; // untranslated variants repeat a translated monster
            foreach (var drop in fields[6].Split(' ', StringSplitOptions.RemoveEmptyEntries).Chunk(2).Where(d => d.Length == 2))
                drops.Add((drop[0], name, double.Parse(drop[1], CultureInfo.InvariantCulture)));
        }
        foreach (var byItem in drops.GroupBy(d => d.Id))
            foreach (var drop in byItem.OrderByDescending(d => d.Chance).DistinctBy(d => d.Monster).Take(MaxMonsters))
                Add(byItem.Key, "monster", drop.Monster, null, drop.Chance);

        // Festival stalls last: they open only for a day or two.
        var offers = ShopOffers(game).ToDictionary(o => o.Key, o => o.Value.OrderBy(x => (string)x["shop"]! == "축제 상점").ToList());
        foreach (var id in ids)
            foreach (var offer in offers.GetValueOrDefault(id) ?? new())
                Add(id, "shop", OfferLabel(offer));
        // Seeds and saplings to buy, for what is grown.
        foreach (var (seedId, harvestIds) in game.Crops.Where(c => !WildSeeds.ContainsKey(c.Key)).Select(c => (c.Key, new[] { c.Value.HarvestItemId }))
            .Concat(game.Load<Dictionary<string, FruitTreeData>>("Data/FruitTrees").Select(t => (t.Key, t.Value.Fruit.Select(f => f.ItemId).ToArray()))))
            foreach (var offer in offers.GetValueOrDefault(seedId) ?? new())
                foreach (var harvestId in harvestIds)
                    Add(harvestId, "seedShop", OfferLabel(offer));

        var result = new JsonObject();
        foreach (var id in ids)
        {
            if (BundleCategories.TryGetValue(id, out var category))
            {
                result[id] = new JsonObject
                {
                    ["nameKo"] = category.Name,
                    ["description"] = category.Description,
                    ["sources"] = new JsonArray(category.Items.Select(i => (JsonNode)Source("any", game.ObjectName(i)!, null)).DistinctBy(s => (string)s["label"]!).ToArray()),
                };
                continue;
            }
            var entry = Base(game, id);
            entry["name"] = game.Objects[id].Name;
            if (game.Objects[id].Price > 0) entry["price"] = game.Objects[id].Price;
            // The seasons it is grown or found in; left out when some way to get it works all year.
            var main = sources[id].Where(s => (string)s["kind"]! is "crop" or "forage" or "tree" or "artifactSpot" or "animal"
                || s.ContainsKey("seasons")).ToList();
            var yearRound = main.Any(s => !s.ContainsKey("seasons") && !((string)s["label"]!).StartsWith("진저 섬"));
            if (main.Count > 0 && !yearRound)
            {
                var seasons = main.SelectMany(s => s["seasons"]?.AsArray().Select(x => (string)x!) ?? Enumerable.Empty<string>()).ToHashSet();
                if (seasons.Count is > 0 and < 4) entry["seasons"] = Array(Seasons.Where(seasons.Contains));
            }
            entry["sources"] = new JsonArray(sources[id].Select(s => (JsonNode)s).ToArray());
            if (sources[id].Count == 0) Console.WriteLine($"No source for bundle item {id} ({entry["nameKo"]})");
            result[id] = entry;
        }
        return result;
    }

    private static string OfferLabel(JsonObject offer)
    {
        var cost = offer.ContainsKey("trade") ? $"{offer["trade"]} {offer["tradeCount"]}개와 교환"
            : offer.ContainsKey("price") ? $"{(int)offer["price"]!:N0}골드" : "가끔, 가격은 그때그때 다름";
        return $"{offer["shop"]} ({cost}{(offer.ContainsKey("fromYear") ? ", 2년차부터" : "")})";
    }

    /// <summary>Time a machine takes; a full day passes 1,600 minutes.</summary>
    private static string Duration(int minutes) =>
        minutes < 60 ? $"{minutes}분" : minutes < 1440 ? $"{minutes / 60}시간" + (minutes % 60 > 0 ? $" {minutes % 60}분" : "") : $"약 {Math.Ceiling(minutes / 1600.0)}일";

    private static HashSet<string>? ConditionSeasons(string? condition)
    {
        var match = Regex.Match(condition ?? "", @"(?<!!)LOCATION_SEASON (?:Here|Target) ((?:(?:spring|summer|fall|winter) ?)+)", RegexOptions.IgnoreCase);
        return match.Success ? match.Groups[1].Value.ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries).ToHashSet() : null;
    }
}
