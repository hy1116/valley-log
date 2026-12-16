using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

static partial class Generators
{
    /// <summary>
    /// 진행도를 셀 수 있는 업적의 조건. 게임 데이터에는 없고 게임 코드(Stats.checkFor…Achievements)에 있어서 손으로 적는다.
    /// 무엇을 세는지는 서버의 Achievement.Metric과 같다. Count가 null이면 도감 전체다.
    /// </summary>
    private static readonly Dictionary<int, (string Metric, int? Count)> AchievementGoals = new()
    {
        [0] = ("EARNED", 15_000), [1] = ("EARNED", 50_000), [2] = ("EARNED", 250_000), [3] = ("EARNED", 1_000_000), [4] = ("EARNED", 10_000_000),
        [5] = ("MUSEUM", null), [28] = ("MUSEUM", 40),
        [6] = ("FRIENDS_5_HEARTS", 1), [11] = ("FRIENDS_5_HEARTS", 4), [12] = ("FRIENDS_5_HEARTS", 10), [13] = ("FRIENDS_5_HEARTS", 20),
        [7] = ("FRIENDS_10_HEARTS", 1), [9] = ("FRIENDS_10_HEARTS", 8),
        [15] = ("COOKED", 10), [16] = ("COOKED", 25), [17] = ("COOKED", null),
        [18] = ("HOUSE", 1), [19] = ("HOUSE", 2),
        [20] = ("CRAFTED", 15), [21] = ("CRAFTED", 30), [22] = ("CRAFTED", null),
        [24] = ("FISH_KINDS", 10), [25] = ("FISH_KINDS", 24), [26] = ("FISH_KINDS", null), [27] = ("FISH_CAUGHT", 100),
        [29] = ("QUESTS", 10), [30] = ("QUESTS", 40),
        [31] = ("POLYCULTURE", null), [32] = ("MONOCULTURE", 300), [34] = ("SHIPPED", null),
    };

    /// <summary>
    /// Data/Achievements: "이름^설명^달성 전에도 보이는지^먼저 달성할 업적^모자". 다품종·단일 재배에는 게임이 세는 작물을 함께 담는다.
    /// </summary>
    public static IEnumerable<JsonObject> AchievementList(Game game)
    {
        foreach (var (id, raw) in game.Load<Dictionary<int, string>>("Data/Achievements"))
        {
            var fields = raw.Split('^');
            var entry = new JsonObject { ["id"] = id.ToString(), ["name"] = fields[0], ["hidden"] = fields[2] != "true" };
            if (AchievementGoals.TryGetValue(id, out var goal))
            {
                entry["metric"] = goal.Metric;
                if (goal.Count != null) entry["count"] = goal.Count;
                var crops = game.Crops.Values.Where(c => goal.Metric switch
                {
                    "POLYCULTURE" => c.CountForPolyculture,
                    "MONOCULTURE" => c.CountForMonoculture,
                    _ => false,
                });
                var targets = crops.Select(c => c.HarvestItemId.Replace("(O)", "")).Distinct().ToList();
                if (targets.Count > 0) entry["targets"] = Array(targets);
            }
            yield return entry;
        }
    }

    public static JsonObject Achievements(Game game, List<string> ids)
    {
        var korean = game.Load<Dictionary<int, string>>("Data/Achievements.ko-KR");
        // 달성하면 모자 쥐가 파는 모자. 업적 데이터의 모자 번호는 1.6의 새 모자를 몰라서 상점의 조건을 본다.
        var hats = game.Shops["HatMouse"].Items
            .Select(i => (i.ItemId, Match: Regex.Match(i.Condition ?? "", @"^PLAYER_HAS_ACHIEVEMENT Current (\d+)$")))
            .Where(i => i.Match.Success)
            .ToLookup(i => i.Match.Groups[1].Value, i => game.ItemName(i.ItemId) ?? i.ItemId);
        var result = new JsonObject();
        foreach (var id in ids)
        {
            var fields = korean[int.Parse(id)].Split('^');
            result[id] = new JsonObject
            {
                ["nameKo"] = fields[0],
                ["descriptionKo"] = fields[1].TrimEnd('.'),
                ["hats"] = Array(hats[id]),
            };
        }
        return result;
    }
}
