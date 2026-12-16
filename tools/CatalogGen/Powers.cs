using System.Text.Json.Nodes;
using StardewValley.GameData.Powers;

static partial class Generators
{
    /// <summary>설명이 없는 특별 아이템이 하는 일. 게임은 이름만 보여 준다.</summary>
    private static readonly Dictionary<string, string> PowerEffects = new()
    {
        ["RustyKey"] = "하수도에 들어갈 수 있습니다.",
        ["ClubCard"] = "칼리코 사막 오아시스 안쪽의 카지노에 들어갈 수 있습니다.",
        ["SpecialCharm"] = "매일의 운이 조금 좋아집니다.",
        ["SkullKey"] = "사막의 해골 동굴과 스타드롭 주점의 주니모 카트 게임기를 열 수 있습니다.",
        ["MagnifyingGlass"] = "비밀 쪽지를 발견할 수 있습니다.",
        ["DarkTalisman"] = "마녀의 늪으로 가는 동굴의 봉인을 풀 수 있습니다.",
        ["MagicInk"] = "마법사에게 돌려주면 마법사가 농장에 마법 건물을 지어 줍니다.",
    };

    /// <summary>
    /// 얻는 방법. 상점 값을 빼면 게임 데이터에 없고 이벤트와 코드에 흩어져 있어서 손으로 적는다. {가격:상점/아이템}은 그 상점의 값으로 바꾼다.
    /// </summary>
    private static readonly Dictionary<string, string> PowerSources = new()
    {
        ["ForestMagic"] = "마을회관에서 이상한 쪽지를 발견한 뒤, 편지를 받고 마법사의 탑에 찾아가면 배워요.",
        ["DwarvishTranslationGuide"] = "드워프 두루마리 4종을 모두 박물관에 기증하면 받아요.",
        ["RustyKey"] = "박물관에 60개를 기증하면 군터가 농장으로 찾아와 줘요.",
        ["ClubCard"] = "미스터 치의 의뢰 ‘불가사의한 치’를 끝내면 받아요. 버스 정류장 왼쪽 터널의 상자에 배터리 팩을 넣으면 시작돼요.",
        ["SpecialCharm"] = "비밀 쪽지 20번을 보고, 조자마트 옆의 트럭 기사에게 토끼발을 주면 받아요.",
        ["SkullKey"] = "광산 120층의 보물 상자에서 얻어요.",
        ["MagnifyingGlass"] = "겨울에 농장에서 버스 정류장으로 가면 수상한 그림자를 봐요. 마을 놀이터 옆 덤불에서 그림자를 찾으면 받아요.",
        ["DarkTalisman"] = "마을회관이나 조자 개발을 끝낸 뒤 철로에서 마법사를 만나고 크로버스와 이야기하면, 하수도 안쪽 돌연변이 벌레 소굴의 상자에서 얻어요.",
        ["MagicInk"] = "마녀의 늪을 막은 고블린에게 공허 마요네즈를 주고, 마녀의 오두막에서 찾아요.",
        ["BearPaw"] = "비밀 쪽지 23번을 읽고, 메이플 시럽을 가지고 오전 6시~오후 7시에 비밀의 숲에 가면 배워요.",
        ["SpringOnionMastery"] = "빈센트와 재스의 하트를 8개씩 채우고, 봄의 맑은 날 오전 6시~오후 5시에 잉걸불 수액 숲에 가면 배워요.",
        ["KeyToTheTown"] = "진저 섬 치의 호두 방에서 치 보석 {교환:QiGemShop/SHOP_TOWN_KEY}개로 사요.",
        ["Book_PriceCatalogue"] = "서적상에게 {가격:Bookseller/(O)Book_PriceCatalogue}골드에 사요.",
        ["Book_Marlon"] = "모험가의 길드에 처음 들어가면 놓여 있는 선물 상자에서 얻어요.",
        ["Book_Speed"] = "서적상에게 {가격:Bookseller/(O)Book_Speed}골드에 사요.",
        ["Book_Speed2"] = "파트 1을 읽은 뒤 서적상에게 {가격:Bookseller/(O)Book_Speed2}골드에 사요.",
        ["Book_Void"] = "몬스터를 처치하면 아주 드물게 나와요.",
        ["Book_Friendship"] = "시장님 저택의 경품 기계에서 경품 티켓으로 받아요.",
        ["Book_Defense"] = "땅에 꿈틀거리는 유물 지점이나 씨앗 지점을 파면 가끔 나와요.",
        ["Book_Woodcutting"] = "나무를 베면 가끔 나와요.",
        ["Book_WildSeeds"] = "잉걸불 수액 숲에 사는 너구리의 부탁을 두 번째로 들어주면 받아요.",
        ["Book_Roe"] = "낚시 보물 상자에서 가끔 나와요.",
        ["Book_Bombs"] = "광산의 드워프에게 {가격:Dwarf/(O)Book_Bombs}골드에 사요.",
        ["Book_Crabbing"] = "오징어 축제(겨울 12~13일)에서 오징어를 많이 잡아 가장 높은 목표를 채우면 받아요.",
        ["Book_Trash"] = "마을 동쪽 조자마트 오른편에 놓인 선물 상자에서 얻어요.",
        ["Book_Diamonds"] = "진저 섬 화산 던전의 드워프에게 다이아몬드 {교환:VolcanoShop/(O)Book_Diamonds}개로 사요.",
        ["Book_Mystery"] = "미스테리 박스를 열면 가끔 나와요.",
        ["Book_Horse"] = "서적상에게 {가격:Bookseller/(O)Book_Horse}골드에 사요.",
        ["Book_Artifact"] = "대장간에서 유물 상자를 열면 가끔 나와요.",
        ["Book_Grass"] = "서적상에게 {가격:Bookseller/(O)Book_Grass}골드에 사요.",
        ["Book_AnimalCatalogue"] = "2년차부터 마니의 목장에서 {가격:AnimalShop/(O)Book_AnimalCatalogue}골드에 사요.",
    };

    private const string MasterySource = "다섯 기술을 모두 10레벨까지 올리고 경험치를 더 쌓은 뒤, 잉걸불 수액 숲의 마스터리 동굴에서 배워요.";

    /// <summary>
    /// Data/Powers: 게임 메뉴의 "특별 아이템 및 능력". 조건은 모두 메일, 본 이벤트, 통계 중 하나라서 세이브에서도 확인할 수 있다.
    /// </summary>
    public static IEnumerable<JsonObject> PowerList(Game game)
    {
        foreach (var (id, power) in game.Load<Dictionary<string, PowersData>>("Data/Powers"))
        {
            var condition = power.UnlockedCondition.Split(' ');
            var unlock = condition[0] switch
            {
                "PLAYER_HAS_MAIL" when condition.Length == 3 => "MAIL",
                "PLAYER_HAS_SEEN_EVENT" when condition.Length == 3 => "EVENT",
                "PLAYER_STAT" when condition.Length == 4 && condition[3] == "1" => "STAT",
                _ => throw new InvalidOperationException($"Unknown condition of power {id}: {power.UnlockedCondition}"),
            };
            yield return new JsonObject
            {
                ["id"] = id,
                ["name"] = id,
                ["group"] = id.StartsWith("Book_") ? "BOOK" : id.StartsWith("Mastery_") ? "MASTERY" : "ITEM",
                ["unlock"] = unlock,
                ["key"] = condition[2],
                ["shared"] = condition[1] == "Host",
            };
        }
    }

    public static JsonObject Powers(Game game, List<string> ids)
    {
        var powers = game.Load<Dictionary<string, PowersData>>("Data/Powers");
        // 나중에 서적상도 파는 책. 첫 방법을 놓쳤거나 잘 나오지 않을 때 쓸 수 있다.
        var random = game.Shops["Bookseller"].Items.Single(i => i.Id == "RandomBook");
        if (random.Condition != "YEAR 3") throw new InvalidOperationException($"The bookseller's random book changed: {random.Condition}");
        var result = new JsonObject();
        foreach (var id in ids)
        {
            var description = game.Text(powers[id].Description);
            var source = id.StartsWith("Mastery_") ? MasterySource
                : System.Text.RegularExpressions.Regex.Replace(PowerSources[id], @"\{(가격|교환):([^/]+)/([^}]+)\}", m =>
                {
                    var item = game.Shops[m.Groups[2].Value].Items.Single(i => i.ItemId == m.Groups[3].Value);
                    return (m.Groups[1].Value == "가격" ? item.Price : item.TradeItemAmount).ToString("N0");
                });
            if (random.RandomItemId.Contains("(O)" + id)) source += $" 3년차부터는 서적상이 {random.Price:N0}골드에 팔기도 해요.";
            result[id] = new JsonObject
            {
                ["nameKo"] = game.Text(powers[id].DisplayName),
                ["descriptionKo"] = description.Length > 0 ? description : PowerEffects[id],
                ["sourceKo"] = source,
            };
        }
        return result;
    }
}
