using System;
using System.Collections.Generic;
using System.Linq;
using StardewValley;
using StardewValley.GameData;
using StardewValley.GameData.Crops;
using StardewValley.GameData.Objects;
using StardewValley.GameData.Shops;
using ValleyLog.Sync;

namespace ValleyLog
{
    /// <summary>
    /// 씨앗 id가 숫자가 아닌(대부분 다른 모드의) 작물을 서버의 작물 수익 계산표 형식으로 읽는다.
    /// 기본 게임 작물표를 만드는 tools/CatalogGen의 CropList와 같은 규칙을 쓴다. 바꾸면 함께 바꾼다.
    /// 당근 씨앗처럼 id가 숫자가 아닌 기본 게임 작물도 들어가지만 서버가 걸러 낸다.
    /// </summary>
    internal static class ModCrops
    {
        /// <summary>게임 상점 id → 서버가 쓰는 상점 이름.</summary>
        private static readonly Dictionary<string, string> SeedShops = new()
        {
            ["SeedShop"] = "SeedShop", ["Joja"] = "Joja", ["Sandy"] = "Sandy", ["Festival_EggFestival_Pierre"] = "EggFestival",
        };

        private static readonly string[] SeasonNames = { "spring", "summer", "fall", "winter" };

        public static IReadOnlyList<ModCrop> Read()
        {
            Dictionary<string, CropData> crops = DataLoader.Crops(Game1.content);
            IDictionary<string, ObjectData> objects = Game1.objectData;
            Dictionary<string, SortedDictionary<string, int>> prices = SeedPrices(crops, objects);

            var result = new List<ModCrop>();
            foreach (KeyValuePair<string, CropData> pair in crops.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                string seedId = pair.Key;
                CropData crop = pair.Value;
                if (seedId.All(c => c >= '0' && c <= '9')) continue;
                string? harvestId = ObjectId(crop.HarvestItemId);
                // 화분에서만 자라거나 팔 수 없는 것(섬유 같은)은 계산표에 넣지 않는다.
                if (harvestId == null || !objects.TryGetValue(harvestId, out ObjectData? harvest) || harvest.Price <= 1) continue;
                if (crop.Seasons == null || crop.Seasons.Count == 0 || crop.DaysInPhase == null || crop.DaysInPhase.Count == 0) continue;
                int min = Math.Max(1, crop.HarvestMinStack);
                result.Add(new ModCrop(
                    Id: seedId,
                    Name: ItemRegistry.GetDataOrErrorItem("(O)" + harvestId).DisplayName,
                    HarvestId: harvestId,
                    Seasons: crop.Seasons.Select(s => SeasonNames[(int)s]).Distinct().ToList(),
                    PhaseDays: crop.DaysInPhase.ToList(),
                    RegrowDays: Math.Max(0, crop.RegrowDays),
                    HarvestMin: min,
                    HarvestMax: Math.Max(min, crop.HarvestMaxStack),
                    ExtraHarvestChance: Math.Round(Math.Clamp(crop.ExtraHarvestChance, 0, 1), 4),
                    Price: harvest.Price,
                    Category: harvest.Category switch { -75 => "vegetable", -79 => "fruit", -80 => "flower", _ => "other" },
                    Trellis: crop.IsRaised,
                    Paddy: crop.IsPaddyCrop,
                    SeedPrices: prices.TryGetValue(seedId, out SortedDictionary<string, int>? p)
                        ? p
                        : new SortedDictionary<string, int>(StringComparer.Ordinal)));
            }
            return result;
        }

        /// <summary>씨앗 id → 상점 → 가장 싼 가격. 다른 아이템과 바꾸는 것은 뺀다.</summary>
        private static Dictionary<string, SortedDictionary<string, int>> SeedPrices(Dictionary<string, CropData> crops, IDictionary<string, ObjectData> objects)
        {
            Dictionary<string, ShopData> shops = DataLoader.Shops(Game1.content);
            var prices = new Dictionary<string, SortedDictionary<string, int>>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, string> shopKey in SeedShops)
            {
                if (!shops.TryGetValue(shopKey.Key, out ShopData? shop) || shop.Items == null) continue;
                foreach (ShopItemData item in shop.Items)
                {
                    if (item.IsRecipe || !string.IsNullOrEmpty(item.TradeItemId)) continue;
                    string? id = ObjectId(item.ItemId);
                    if (id == null || !crops.ContainsKey(id) || !objects.TryGetValue(id, out ObjectData? seed)) continue;
                    int price = ShopPrice(shop, item, item.Price >= 0 ? item.Price : seed.Price * 2);
                    SortedDictionary<string, int> byShop = prices.TryGetValue(id, out SortedDictionary<string, int>? found)
                        ? found
                        : prices[id] = new SortedDictionary<string, int>(StringComparer.Ordinal);
                    if (!byShop.TryGetValue(shopKey.Value, out int known) || known > price) byShop[shopKey.Value] = price;
                }
            }
            return prices;
        }

        /// <summary>접두사 없는 오브젝트 id. 상점과 작물 데이터는 접두사를 붙이기도 하고 빼기도 한다. 오브젝트가 아니면 null.</summary>
        private static string? ObjectId(string? itemId)
        {
            if (string.IsNullOrEmpty(itemId)) return null;
            if (itemId.StartsWith("(O)", StringComparison.Ordinal)) return itemId.Substring(3);
            return itemId.StartsWith("(", StringComparison.Ordinal) ? null : itemId;
        }

        /// <summary>조자 회원권이 없는 사람에게 상점이 받는 아이템 가격.</summary>
        private static int ShopPrice(ShopData shop, ShopItemData item, int price)
        {
            float own = ApplyModifiers(price, item.PriceModifiers);
            return (int)(item.IgnoreShopPriceModifiers ? own : ApplyModifiers(own, shop.PriceModifiers));
        }

        /// <summary>조건이 없는 가격 변경과 조자의 추가 요금을 적용한다. 조건이 있는 것은 세이브에 따라 다르다.</summary>
        private static float ApplyModifiers(float value, List<QuantityModifier>? modifiers)
        {
            foreach (QuantityModifier modifier in modifiers ?? new List<QuantityModifier>())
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
    }
}
