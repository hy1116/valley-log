using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using StardewValley.GameData.Bundles;

/// <summary>Names and images of what community center bundles give (standard and remixed).</summary>
static partial class Generators
{
    /// <summary>
    /// By type and id: "BO 12" for a big craftable (Keg), "O 621" for any other item, rings included.
    /// <paramref name="withImage"/> are the object ids that have an image of their own already; other rewards use the
    /// image of the recipe that makes them, when there is one.
    /// </summary>
    public static JsonObject BundleRewards(Game game, IEnumerable<string> withImage)
    {
        var keys = new SortedSet<string>(StringComparer.Ordinal);
        foreach (var definition in game.Bundles(localized: false).Values)
        {
            var parts = definition.Split('/')[1].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length > 1) keys.Add($"{(parts[0] == "BO" ? "BO" : "O")} {parts[1]}"); // "R" rings are objects too
        }

        // Remixed bundles name their reward: "2 Cookout Kit".
        foreach (var area in game.Load<List<RandomBundleData>>("Data/RandomBundles"))
            foreach (var bundle in (area.BundleSets ?? new()).SelectMany(s => s.Bundles).Concat(area.Bundles ?? new()))
            {
                if (string.IsNullOrWhiteSpace(bundle.Reward)) continue;
                var name = Regex.Replace(bundle.Reward.Trim(), @"^\d+ +", "");
                if (name == "Battery") name = "Battery Pack";
                // -999: litter, e.g. stones named like the item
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
