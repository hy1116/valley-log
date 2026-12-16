using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using StardewValley.GameData.Bundles;

/// <summary>마을회관 꾸러미(기본과 섞인 것) 보상의 이름과 이미지.</summary>
static partial class Generators
{
    /// <summary>
    /// 종류와 id별: 큰 제작품(술통)은 "BO 12", 반지를 포함한 나머지 아이템은 "O 621".
    /// <paramref name="withImage"/>는 이미 자체 이미지가 있는 아이템 id다. 다른 보상은 그것을 만드는 레시피가 있으면
    /// 그 이미지를 쓴다.
    /// </summary>
    public static JsonObject BundleRewards(Game game, IEnumerable<string> withImage)
    {
        var keys = new SortedSet<string>(StringComparer.Ordinal);
        foreach (var definition in game.Bundles(localized: false).Values)
        {
            var parts = definition.Split('/')[1].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length > 1) keys.Add($"{(parts[0] == "BO" ? "BO" : "O")} {parts[1]}"); // "R" 반지도 아이템이다
        }

        // 섞인 꾸러미는 보상을 이름으로 적는다: "2 Cookout Kit".
        foreach (var area in game.Load<List<RandomBundleData>>("Data/RandomBundles"))
            foreach (var bundle in (area.BundleSets ?? new()).SelectMany(s => s.Bundles).Concat(area.Bundles ?? new()))
            {
                if (string.IsNullOrWhiteSpace(bundle.Reward)) continue;
                var name = Regex.Replace(bundle.Reward.Trim(), @"^\d+ +", "");
                if (name == "Battery") name = "Battery Pack";
                // -999: 잡동사니. 예: 아이템과 이름이 같은 돌
                var objectId = game.Objects.FirstOrDefault(o => o.Value.Name == name && o.Value.Category != -999).Key;
                var bigId = game.BigCraftables.FirstOrDefault(b => b.Value.Name == name).Key;
                if (objectId != null) keys.Add($"O {objectId}");
                else if (bigId != null) keys.Add($"BO {bigId}");
                else Console.WriteLine($"Unknown bundle reward: {bundle.Reward}");
            }

        var recipes = new Dictionary<string, string>();
        foreach (var (recipe, definition) in game.CraftingRecipes)
        {
            var fields = definition.Split('/');
            recipes.TryAdd($"{(fields.Length > 3 && fields[3] == "true" ? "BO" : "O")} {fields[2].Split(' ')[0]}", recipe);
        }
        var own = withImage.Select(id => $"O {id}").ToHashSet();

        var result = new JsonObject();
        foreach (var key in keys)
        {
            var (type, id) = (key.Split(' ')[0], key.Split(' ')[1]);
            var entry = new JsonObject { ["nameKo"] = game.ItemName(type == "BO" ? $"(BC){id}" : id) };
            if (!own.Contains(key) && recipes.TryGetValue(key, out var recipe)) entry["recipe"] = recipe;
            result[key] = entry;
        }
        return result;
    }
}
