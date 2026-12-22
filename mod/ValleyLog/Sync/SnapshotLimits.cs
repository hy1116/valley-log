using System;
using System.Collections.Generic;
using System.Linq;

namespace ValleyLog.Sync
{
    /// <summary>
    /// 스냅샷을 서버의 검증 한도(com.valleylog.farm.FarmSnapshot)에 맞춘다. id가 긴 모드 아이템이나 버전이 긴 모드처럼
    /// 특이한 값 하나 때문에 스냅샷 전체가 거절되지 않게 한다. 키가 너무 긴 항목은 뺀다.
    /// 서버의 카탈로그에는 짧은 기본 게임 id만 있기 때문이다. 자유로운 글은 대신 줄인다.
    /// </summary>
    public static class SnapshotLimits
    {
        public const int MaxFarmers = 16;
        public const int MaxEntries = 1000;
        public const int MaxShippedEntries = 3000;
        public const int MaxMuseumDonations = 500;
        public const int MaxKeyLength = 64;
        public const int MaxRecipeNameLength = 100;
        public const int MaxNameLength = 100;
        public const int MaxShortTextLength = 32;
        public const int MaxModTextLength = 200;
        public const int MaxModVersionLength = 50;

        public static FarmSnapshot Apply(FarmSnapshot snapshot)
        {
            return snapshot with
            {
                GameVersion = Truncate(snapshot.GameVersion, MaxShortTextLength),
                FarmName = Truncate(snapshot.FarmName, MaxNameLength),
                Farmers = snapshot.Farmers.Take(MaxFarmers).Select(Apply).ToList(),
                MuseumDonations = snapshot.MuseumDonations
                    .Where(id => IsValidKey(id, MaxKeyLength))
                    .Take(MaxMuseumDonations)
                    .ToList(),
                SmapiVersion = Truncate(snapshot.SmapiVersion, MaxShortTextLength),
                Mods = snapshot.Mods?
                    .Where(m => IsValidKey(m.Id, MaxModTextLength))
                    .Take(MaxEntries)
                    .Select(m => new InstalledMod(
                        m.Id,
                        Truncate(m.Name, MaxModTextLength) ?? m.Id,
                        Truncate(m.Version, MaxModVersionLength) ?? "",
                        Truncate(m.Author, MaxModTextLength),
                        m.NexusId))
                    .ToList(),
                InstallId = Truncate(snapshot.InstallId, MaxShortTextLength),
                Weather = Truncate(snapshot.Weather, 16),
                ItemsOwned = snapshot.ItemsOwned == null ? null : LimitOwned(snapshot.ItemsOwned),
                ItemNames = snapshot.ItemNames == null ? null : LimitNames(snapshot.ItemNames),
                ModFish = snapshot.ModFish == null ? null : LimitNames(snapshot.ModFish),
                ModVillagers = snapshot.ModVillagers == null ? null : LimitVillagers(snapshot.ModVillagers),
                ModCrops = snapshot.ModCrops?
                    .Where(c => IsValidKey(c.Id, MaxKeyLength) && IsValidKey(c.HarvestId, MaxKeyLength) && !string.IsNullOrWhiteSpace(c.Name)
                        && c.Seasons.Count is > 0 and <= 4 && c.Seasons.All(s => IsValidKey(s, MaxShortTextLength))
                        && c.PhaseDays.Count is > 0 and <= MaxCropPhases && c.PhaseDays.All(d => d is >= 0 and <= MaxCropDays)
                        && c.RegrowDays is >= 0 and <= MaxCropDays && c.HarvestMin >= 1 && c.HarvestMax >= c.HarvestMin && c.HarvestMax <= MaxCropHarvest
                        && c.ExtraHarvestChance is >= 0 and <= 1 && c.Price >= 0 && IsValidKey(c.Category, MaxShortTextLength))
                    .Take(MaxModCrops)
                    .Select(c => c with
                    {
                        Name = Truncate(c.Name, MaxNameLength)!,
                        SeedPrices = Limit(c.SeedPrices.Where(p => p.Value >= 0), MaxSeedShops, MaxShortTextLength),
                    })
                    .ToList(),
                Storages = snapshot.Storages?
                    .Where(s => IsValidKey(s.Kind, MaxShortTextLength))
                    .Select(s => s with
                    {
                        Place = Truncate(s.Place, MaxNameLength),
                        Name = Truncate(s.Name, MaxNameLength),
                        Color = s.Color is { Length: 7 } color && color[0] == '#' ? color : null,
                        Items = Limit(s.Items.Where(i => i.Value > 0), MaxStorageItems),
                    })
                    .Where(s => s.Items.Count > 0)
                    .Take(MaxStorages)
                    .ToList(),
                CommunityCenter = snapshot.CommunityCenter == null ? null : Apply(snapshot.CommunityCenter),
                LostBooksFound = snapshot.LostBooksFound is int books ? Math.Clamp(books, 0, MaxLostBooks) : null,
                BooksellerDays = snapshot.BooksellerDays?.Where(d => d is >= 1 and <= MaxDayOfMonth).Take(MaxBooksellerDays).ToList(),
                Rarecrows = snapshot.Rarecrows?.Where(id => IsValidKey(id, MaxKeyLength)).Take(MaxRarecrows).ToList(),
                GoldenWalnuts = snapshot.GoldenWalnuts == null ? null : snapshot.GoldenWalnuts with
                {
                    Found = Math.Clamp(snapshot.GoldenWalnuts.Found, 0, MaxWalnuts),
                    Held = Math.Clamp(snapshot.GoldenWalnuts.Held, 0, MaxWalnuts),
                    LimitedDrops = Limit(snapshot.GoldenWalnuts.LimitedDrops, MaxWalnutSources),
                    Collected = snapshot.GoldenWalnuts.Collected?
                        .Where(key => IsValidKey(key, MaxKeyLength))
                        .Take(MaxWalnutSpots)
                        .ToList(),
                },
                Crops = snapshot.Crops?
                    .Where(c => IsValidKey(c.Location, MaxShortTextLength) && IsValidKey(c.SeedId, MaxKeyLength)
                        && (c.HarvestId == null || IsValidKey(c.HarvestId, MaxKeyLength)) && c.Tiles > 0)
                    .Take(MaxCropGroups)
                    .Select(c => c with
                    {
                        Name = Truncate(c.Name, MaxNameLength),
                        Fertilizer = Truncate(c.Fertilizer, MaxKeyLength),
                    })
                    .ToList(),
                FruitTrees = snapshot.FruitTrees?
                    .Where(t => IsValidKey(t.Location, MaxShortTextLength) && IsValidKey(t.TreeId, MaxKeyLength)
                        && (t.FruitId == null || IsValidKey(t.FruitId, MaxKeyLength)) && t.Trees > 0)
                    .Take(MaxFruitTreeGroups)
                    .Select(t => t with
                    {
                        Name = Truncate(t.Name, MaxNameLength),
                        DaysToMature = Math.Max(0, t.DaysToMature),
                        Fruits = Math.Clamp(t.Fruits, 0, MaxFruitsOnTree),
                        Quality = Math.Clamp(t.Quality, 0, 3),
                    })
                    .ToList(),
                GiantCrops = snapshot.GiantCrops?
                    .Where(c => IsValidKey(c.Location, MaxShortTextLength) && IsValidKey(c.CropId, MaxKeyLength)
                        && (c.HarvestId == null || IsValidKey(c.HarvestId, MaxKeyLength)) && c.Count > 0)
                    .Take(MaxGiantCropGroups)
                    .ToList(),
                Buildings = snapshot.Buildings == null ? null : snapshot.Buildings with
                {
                    Farm = snapshot.Buildings.Farm
                        .Where(b => IsValidKey(b.Type, MaxKeyLength))
                        .Take(MaxBuildings)
                        .ToList(),
                },
            };
        }

        public const int MaxBuildings = 300;

        /// <summary>상자가 수백 개인 농장도 있다. 상자 하나는 기본 게임에서 70칸까지지만 모드가 늘릴 수 있다.</summary>
        public const int MaxStorages = 500;
        public const int MaxStorageItems = 300;
        public const int MaxItemNames = 1000;

        /// <summary>같은 작물과 상태로 묶은 밭의 수. 농장 하나에 수십 개를 넘는 일은 드물다.</summary>
        public const int MaxCropGroups = 500;
        public const int MaxFruitTreeGroups = 300;
        /// <summary>기본 게임은 3개까지지만 모드가 늘릴 수 있다.</summary>
        public const int MaxFruitsOnTree = 100;
        public const int MaxGiantCropGroups = 100;
        public const int MaxModCrops = 300;
        public const int MaxCropPhases = 20;
        public const int MaxCropDays = 1000;
        public const int MaxCropHarvest = 1000;
        public const int MaxSeedShops = 20;
        public const int MaxProfessions = 100;
        public const int MaxAchievements = 200;
        public const int MaxPowers = 500;
        public const int MaxSecretNotes = 500;
        public const int MaxToolLevel = 10;
        public const int MaxBooksellerDays = 10;
        public const int MaxRarecrows = 20;
        public const int MaxDayOfMonth = 31;

        public const int MaxQuests = 100;
        public const int MaxQuestTitleLength = 200;
        public const int MaxQuestDescriptionLength = 1000;
        public const int MaxQuestObjectives = 20;
        public const int MaxQuestObjectiveLength = 300;

        /// <summary>모드가 호두를 늘릴 수는 있지만 이만큼은 아니다.</summary>
        public const int MaxWalnuts = 1000;
        public const int MaxWalnutSources = 100;
        public const int MaxWalnutSpots = 500;

        /// <summary>기본 게임에는 잃어버린 책이 21권 있다. 모드가 늘릴 수 있어 넉넉히 둔다.</summary>
        public const int MaxLostBooks = 1000;

        public const int MaxBundles = 200;
        public const int MaxBundleKeyLength = 100;
        public const int MaxBundleDefinitionLength = 2000;
        public const int MaxBundleSlots = 100;

        /// <summary>정의가 너무 긴 꾸러미는 뺀다. 모드 아이템 id는 길 수 있어서 여유를 더 준다.</summary>
        private static CommunityCenterData Apply(CommunityCenterData cc)
        {
            return cc with
            {
                BundleData = cc.BundleData
                    .Where(b => IsValidKey(b.Key, MaxBundleKeyLength) && b.Value.Length <= MaxBundleDefinitionLength)
                    .Take(MaxBundles)
                    .ToDictionary(b => b.Key, b => b.Value),
                BundleProgress = cc.BundleProgress
                    .Where(b => IsValidKey(b.Key, MaxShortTextLength) && b.Value.Count <= MaxBundleSlots)
                    .Take(MaxBundles)
                    .ToDictionary(b => b.Key, b => b.Value),
                ItemNames = cc.ItemNames
                    .Where(i => IsValidKey(i.Key, MaxBundleKeyLength))
                    .Take(MaxEntries)
                    .ToDictionary(i => i.Key, i => Truncate(i.Value, MaxNameLength) ?? i.Key),
            };
        }

        private static FarmerData Apply(FarmerData farmer)
        {
            return farmer with
            {
                Name = Truncate(farmer.Name, MaxNameLength) ?? "",
                FishCaught = Limit(farmer.FishCaught),
                FriendshipPoints = Limit(farmer.FriendshipPoints),
                CookingRecipesKnown = farmer.CookingRecipesKnown?
                    .Where(name => IsValidKey(name, MaxRecipeNameLength))
                    .Take(MaxEntries)
                    .ToList(),
                RecipesCooked = farmer.RecipesCooked == null ? null : Limit(farmer.RecipesCooked),
                ItemsShipped = farmer.ItemsShipped == null ? null : Limit(farmer.ItemsShipped, MaxShippedEntries),
                CraftingRecipes = farmer.CraftingRecipes == null ? null : Limit(farmer.CraftingRecipes, MaxEntries, MaxRecipeNameLength),
                MonstersKilled = farmer.MonstersKilled == null ? null : Limit(farmer.MonstersKilled),
                Professions = farmer.Professions?.Take(MaxProfessions).ToList(),
                Achievements = farmer.Achievements?.Take(MaxAchievements).ToList(),
                Powers = farmer.Powers?.Where(id => IsValidKey(id, MaxKeyLength)).Take(MaxPowers).ToList(),
                SecretNotes = farmer.SecretNotes?.Take(MaxSecretNotes).ToList(),
                Tools = farmer.Tools == null ? null : Apply(farmer.Tools),
                MasteryExperience = farmer.MasteryExperience is int mastery ? Math.Max(0, mastery) : null,
                Quests = farmer.Quests?.Where(q => !string.IsNullOrWhiteSpace(q.Title)).Take(MaxQuests).Select(Apply).ToList(),
            };
        }

        /// <summary>다른 모드가 단계를 늘려도 서버가 받는 범위 안에 둔다. 모르는 도구 종류는 뺀다.</summary>
        private static ToolsData Apply(ToolsData tools)
        {
            static int? Level(int? level) => level is int l ? Math.Clamp(l, 0, MaxToolLevel) : null;
            return new ToolsData(
                Level(tools.Hoe), Level(tools.Pickaxe), Level(tools.Axe), Level(tools.WateringCan), Level(tools.Pan),
                Math.Clamp(tools.TrashCan, 0, MaxToolLevel),
                tools.Upgrading is { } u && IsValidKey(u.Tool, MaxShortTextLength)
                    ? new ToolUpgrade(u.Tool, Math.Clamp(u.Level, 0, MaxToolLevel), Math.Max(0, u.DaysLeft))
                    : null);
        }

        private static QuestData Apply(QuestData quest)
        {
            return quest with
            {
                Title = Truncate(quest.Title, MaxQuestTitleLength)!,
                Description = Truncate(quest.Description, MaxQuestDescriptionLength),
                Objectives = quest.Objectives
                    .Where(o => !string.IsNullOrWhiteSpace(o.Text))
                    .Take(MaxQuestObjectives)
                    .Select(o => o with { Text = Truncate(o.Text, MaxQuestObjectiveLength)! })
                    .ToList(),
            };
        }

        private static IReadOnlyDictionary<string, IReadOnlyList<int>> LimitOwned(IReadOnlyDictionary<string, IReadOnlyList<int>> source)
        {
            var result = new SortedDictionary<string, IReadOnlyList<int>>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, IReadOnlyList<int>> pair in source.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (result.Count >= MaxShippedEntries) break;
                if (IsValidKey(pair.Key, MaxKeyLength) && pair.Value.Count == 4) result[pair.Key] = pair.Value;
            }
            return result;
        }

        private static IReadOnlyDictionary<string, ModVillager> LimitVillagers(IReadOnlyDictionary<string, ModVillager> source)
        {
            var result = new SortedDictionary<string, ModVillager>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, ModVillager> pair in source.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (result.Count >= MaxItemNames) break;
                if (IsValidKey(pair.Key, MaxKeyLength) && !string.IsNullOrWhiteSpace(pair.Value.Name))
                {
                    result[pair.Key] = pair.Value with { Name = Truncate(pair.Value.Name, MaxNameLength)! };
                }
            }
            return result;
        }

        private static IReadOnlyDictionary<string, string> LimitNames(IReadOnlyDictionary<string, string> source)
        {
            var result = new SortedDictionary<string, string>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, string> pair in source.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (result.Count >= MaxItemNames) break;
                if (IsValidKey(pair.Key, MaxKeyLength) && !string.IsNullOrWhiteSpace(pair.Value)) result[pair.Key] = Truncate(pair.Value, MaxNameLength)!;
            }
            return result;
        }

        /// <summary>키가 허용되는 항목만 남기고, 지문이 흔들리지 않도록 정렬한다.</summary>
        private static IReadOnlyDictionary<string, int> Limit(IEnumerable<KeyValuePair<string, int>> source, int maxEntries = MaxEntries, int maxKeyLength = MaxKeyLength)
        {
            var result = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int> pair in source.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (result.Count >= maxEntries) break;
                if (IsValidKey(pair.Key, maxKeyLength)) result[pair.Key] = pair.Value;
            }
            return result;
        }

        private static bool IsValidKey(string? key, int maxLength)
        {
            return !string.IsNullOrWhiteSpace(key) && key.Length <= maxLength;
        }

        private static string? Truncate(string? text, int maxLength)
        {
            return text == null || text.Length <= maxLength ? text : text.Substring(0, maxLength);
        }
    }
}
