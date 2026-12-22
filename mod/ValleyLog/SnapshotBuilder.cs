using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Xna.Framework;
using StardewModdingAPI;
using StardewValley;
using StardewValley.Locations;
using StardewValley.Quests;
using StardewValley.SpecialOrders;
using StardewValley.TerrainFeatures;
using ValleyLog.Sync;

namespace ValleyLog
{
    /// <summary>지금 게임 상태를 읽는다. 반드시 게임 스레드에서 실행한다.</summary>
    internal static class SnapshotBuilder
    {
        private const string MuseumLocation = "ArchaeologyHouse";

        /// <param name="modRegistry">함께 보낼 설치된 모드. null이면 모드 목록을 뺀다.</param>
        /// <param name="onPartFailed">덤으로 보내는 부분(과일나무 등)을 읽지 못했을 때. 그 부분만 빼고 나머지는 보낸다.</param>
        public static FarmSnapshot Build(IModRegistry? modRegistry, string? installId, Action<Exception>? onPartFailed = null)
        {
            // 접속하지 않은 일꾼도 포함한다. 주인 없는 오두막에는 이름 없는 일꾼이 있다.
            List<FarmerData> farmers = Game1.getAllFarmers()
                .Where(f => !string.IsNullOrWhiteSpace(f.Name))
                .OrderByDescending(f => f.IsMainPlayer)
                .ThenBy(f => f.UniqueMultiplayerID)
                .Select(ToFarmerData)
                .ToList();
            StoredItems? stored = ReadPart(ReadStorages, onPartFailed);

            return SnapshotLimits.Apply(new FarmSnapshot(
                CapturedAt: DateTimeOffset.UtcNow,
                GameVersion: Game1.version,
                FarmName: Game1.player.farmName.Value,
                Date: new GameDate(Game1.year, Game1.currentSeason, Game1.dayOfMonth),
                Farmers: farmers,
                MuseumDonations: ReadMuseumDonations(),
                SmapiVersion: Constants.ApiVersion.ToString(),
                Mods: modRegistry == null ? null : ReadMods(modRegistry),
                InstallId: string.IsNullOrWhiteSpace(installId) ? null : installId,
                CommunityCenter: ReadCommunityCenter(),
                Weather: ReadWeather(),
                // 정시 단위로 보낸다. 물고기 시간이 정시 기준이고, 게임 시간 10분마다 동기화하는 것은 낭비다.
                TimeOfDay: Game1.timeOfDay / 100 * 100,
                ItemsOwned: ReadItemsOwned(),
                GoldenWalnuts: ReadGoldenWalnuts(),
                Crops: ReadCrops(),
                Buildings: ReadBuildings(),
                UnlockedAreas: ReadUnlockedAreas(),
                FruitTrees: ReadPart(ReadFruitTrees, onPartFailed),
                GiantCrops: ReadPart(ReadGiantCrops, onPartFailed),
                ItemNames: stored?.Names,
                Storages: stored?.Storages,
                // 박물관 도서관의 잃어버린 책. 모든 농부가 함께 모은다.
                LostBooksFound: Game1.netWorldState.Value.LostBooksFound,
                ModFish: ReadPart(ReadModFish, onPartFailed),
                ModCrops: ReadPart(ModCrops.Read, onPartFailed),
                ModVillagers: ReadPart(ReadModVillagers, onPartFailed),
                // 게임이 세이브와 연도마다 다르게 정해서 서버가 계산할 수 없다.
                BooksellerDays: ReadPart(() => Utility.getDaysOfBooksellerThisSeason().OrderBy(d => d).ToList(), onPartFailed),
                Rarecrows: ReadPart(ReadRarecrows, onPartFailed)));
        }

        /// <summary>
        /// 게임의 물고기 도감에 드는 물고기 중 id가 숫자가 아닌 것(대부분 다른 모드의 물고기)의 게임 언어로 된 이름.
        /// 서버는 기본 게임 물고기만 알아서, 대확장 같은 모드의 물고기를 도감에 보여 주려면 이름이 필요하다.
        /// 망둥이처럼 id가 숫자가 아닌 기본 게임 물고기도 들어가지만 서버가 걸러 낸다.
        /// </summary>
        private static IReadOnlyDictionary<string, string> ReadModFish()
        {
            var names = new SortedDictionary<string, string>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, StardewValley.GameData.Objects.ObjectData> pair in Game1.objectData)
            {
                var data = pair.Value;
                if (data.Type != "Fish" || data.Category != StardewValley.Object.FishCategory || data.ExcludeFromFishingCollection) continue;
                if (pair.Key.All(c => c >= '0' && c <= '9')) continue;
                names[pair.Key] = ItemRegistry.GetDataOrErrorItem("(O)" + pair.Key).DisplayName;
            }
            return names;
        }

        /// <summary>
        /// 사귈 수 있는 주민의 게임 언어로 된 이름과 연애 가능 여부. 서버는 기본 게임 주민만 알아서,
        /// 대확장 같은 모드의 주민을 호감도 목록에 보여 주려면 이름이 필요하다. 호감도 점수는 농부 데이터로 따로 간다.
        /// </summary>
        private static IReadOnlyDictionary<string, ModVillager> ReadModVillagers()
        {
            var villagers = new SortedDictionary<string, ModVillager>(StringComparer.Ordinal);
            Utility.ForEachVillager(npc =>
            {
                if (npc.CanSocialize && !villagers.ContainsKey(npc.Name)) villagers[npc.Name] = new ModVillager(npc.displayName, npc.datable.Value);
                return true;
            });
            return villagers;
        }

        /// <summary>새로 넣은 부분이 다른 모드의 특이한 나무 같은 것 때문에 실패해도 동기화 전체가 멈추지 않게 한다.</summary>
        private static T? ReadPart<T>(Func<T> read, Action<Exception>? onFailed) where T : class
        {
            try
            {
                return read();
            }
            catch (Exception e)
            {
                onFailed?.Invoke(e);
                return null;
            }
        }

        /// <summary>버스는 꾸러미(ccVault)나 조자(jojaVault)로, 진저섬으로 가는 배는 윌리의 가게에서 고친다.</summary>
        private static UnlockedAreas ReadUnlockedAreas()
        {
            var mail = Game1.MasterPlayer.mailReceived;
            return new UnlockedAreas(
                Desert: mail.Contains("ccVault") || mail.Contains("jojaVault"),
                Island: mail.Contains("willyBoatFixed"));
        }

        private static BuildingsData ReadBuildings()
        {
            List<FarmBuilding> buildings = Game1.getFarm().buildings
                .Select(b => new FarmBuilding(
                    Type: b.buildingType.Value,
                    ConstructionDaysLeft: b.daysOfConstructionLeft.Value > 0 ? b.daysOfConstructionLeft.Value : null,
                    UpgradeDaysLeft: b.daysUntilUpgrade.Value > 0 ? b.daysUntilUpgrade.Value : null))
                .OrderBy(b => b.Type, StringComparer.Ordinal)
                .ThenBy(b => b.ConstructionDaysLeft ?? 0)
                .ThenBy(b => b.UpgradeDaysLeft ?? 0)
                .ToList();
            Farmer host = Game1.MasterPlayer;
            return new BuildingsData(
                HouseUpgradeLevel: host.HouseUpgradeLevel,
                HouseUpgradeDaysLeft: host.daysUntilHouseUpgrade.Value > 0 ? host.daysUntilHouseUpgrade.Value : null,
                Farm: buildings,
                PamHouse: host.mailReceived.Contains("pamHouseUpgrade"),
                Shortcuts: host.mailReceived.Contains("communityUpgradeShortcuts"));
        }

        /// <summary>갈아 놓은 땅이 밭인 장소: 농장, 온실, 진저섬 농장.</summary>
        private static readonly string[] CropLocations = { "Farm", "Greenhouse", "IslandWest" };

        private static IReadOnlyList<PlantedCrop> ReadCrops()
        {
            var tiles = new List<PlantedCrop>();
            foreach (string name in CropLocations)
            {
                GameLocation? location = Game1.getLocationFromName(name);
                if (location == null) continue;
                foreach (TerrainFeature feature in location.terrainFeatures.Values)
                {
                    if (feature is not HoeDirt { crop: { } crop } dirt || crop.forageCrop.Value) continue;
                    string? seedId = crop.netSeedIndex.Value;
                    if (string.IsNullOrEmpty(seedId)) continue;
                    string? harvestId = string.IsNullOrEmpty(crop.indexOfHarvest.Value) ? null : ItemIds.Unqualify(crop.indexOfHarvest.Value);
                    tiles.Add(new PlantedCrop(
                        Location: name,
                        SeedId: ItemIds.Unqualify(seedId),
                        HarvestId: harvestId,
                        Name: harvestId == null ? null : ItemRegistry.GetDataOrErrorItem("(O)" + harvestId).DisplayName,
                        Price: harvestId != null && Game1.objectData.TryGetValue(harvestId, out var data) ? data.Price : null,
                        Tiles: 1,
                        DaysToHarvest: CropTiles.DaysToHarvest(crop.phaseDays.ToList(), crop.currentPhase.Value, crop.dayOfCurrentPhase.Value,
                            crop.fullyGrown.Value, crop.dead.Value),
                        RegrowDays: Math.Max(0, crop.GetData()?.RegrowDays ?? 0),
                        Fertilizer: string.IsNullOrEmpty(dirt.fertilizer.Value)
                            ? null
                            : string.Join("|", dirt.fertilizer.Value.Split('|').Select(ItemIds.Unqualify)),
                        Watered: dirt.isWatered(),
                        Dead: crop.dead.Value));
                }
            }
            return CropTiles.Group(tiles);
        }

        /// <summary>농장, 온실, 진저섬 농장의 과일나무. 그루터기는 뺀다.</summary>
        private static IReadOnlyList<PlantedFruitTree> ReadFruitTrees()
        {
            var trees = new List<PlantedFruitTree>();
            foreach (string name in CropLocations)
            {
                GameLocation? location = Game1.getLocationFromName(name);
                if (location == null) continue;
                foreach (TerrainFeature feature in location.terrainFeatures.Values)
                {
                    if (feature is not FruitTree tree || tree.stump.Value || string.IsNullOrEmpty(tree.treeId.Value)) continue;
                    string? fruitItem = tree.GetData()?.Fruit?.FirstOrDefault()?.ItemId;
                    string? fruitId = string.IsNullOrEmpty(fruitItem) ? null : ItemIds.Unqualify(fruitItem);
                    trees.Add(new PlantedFruitTree(
                        Location: name,
                        TreeId: ItemIds.Unqualify(tree.treeId.Value),
                        FruitId: fruitId,
                        Name: fruitId == null ? null : ItemRegistry.GetDataOrErrorItem("(O)" + fruitId).DisplayName,
                        Price: fruitId != null && Game1.objectData.TryGetValue(fruitId, out var data) ? data.Price : null,
                        Trees: 1,
                        DaysToMature: Math.Max(0, tree.daysUntilMature.Value),
                        Fruits: tree.fruit.Count,
                        Quality: CropTiles.FruitQuality(tree.daysUntilMature.Value, tree.struckByLightningCountdown.Value > 0)));
                }
            }
            return CropTiles.GroupTrees(trees);
        }

        /// <summary>농장, 온실, 진저섬 농장의 거대 작물.</summary>
        private static IReadOnlyList<GiantCropGroup> ReadGiantCrops()
        {
            var crops = new List<GiantCropGroup>();
            foreach (string name in CropLocations)
            {
                GameLocation? location = Game1.getLocationFromName(name);
                if (location == null) continue;
                foreach (ResourceClump clump in location.resourceClumps)
                {
                    if (clump is not GiantCrop giant || string.IsNullOrEmpty(giant.Id)) continue;
                    string? from = giant.GetData()?.FromItemId;
                    crops.Add(new GiantCropGroup(name, giant.Id, string.IsNullOrEmpty(from) ? null : ItemIds.Unqualify(from), 1));
                }
            }
            return CropTiles.GroupGiantCrops(crops);
        }

        private static GoldenWalnutData ReadGoldenWalnuts()
        {
            var drops = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int> pair in Game1.player.team.limitedNutDrops.Pairs)
                drops[pair.Key] = pair.Value;
            var collected = new SortedSet<string>(Game1.player.team.collectedNutTracker, StringComparer.Ordinal);
            if (Game1.netWorldState.Value.GoldenCoconutCracked)
                collected.Add("GoldenCoconut"); // 게임은 이것만 따로 기록한다
            return new GoldenWalnutData(Game1.netWorldState.Value.GoldenWalnutsFound, Game1.netWorldState.Value.GoldenWalnuts, drops, collected.ToList());
        }

        private static CommunityCenterData ReadCommunityCenter()
        {
            var bundleData = new SortedDictionary<string, string>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, string> pair in Game1.netWorldState.Value.BundleData)
            {
                bundleData[pair.Key] = pair.Value;
            }

            var progress = new SortedDictionary<string, IReadOnlyList<bool>>(StringComparer.Ordinal);
            foreach (KeyValuePair<int, bool[]> pair in Game1.netWorldState.Value.Bundles.Pairs)
            {
                progress[pair.Key.ToString()] = pair.Value.ToArray();
            }

            // 플레이어에게 보이는 이름. 모드 아이템(예: Stardew Valley Expanded)도 읽을 수 있는 이름을 갖는다.
            var itemNames = new SortedDictionary<string, string>(StringComparer.Ordinal);
            foreach (string definition in bundleData.Values)
            {
                foreach (string id in BundleItemIds(definition))
                {
                    if (!itemNames.ContainsKey(id))
                        itemNames[id] = ItemRegistry.GetDataOrErrorItem(id).DisplayName;
                }
            }

            return new CommunityCenterData(bundleData, progress, itemNames, Game1.MasterPlayer.mailReceived.Contains("JojaMember"));
        }

        /// <summary>꾸러미 정의("name/reward/id count quality .../...")의 아이템 id. -1은 골드다.</summary>
        private static IEnumerable<string> BundleItemIds(string definition)
        {
            string[] fields = definition.Split('/');
            if (fields.Length < 3)
                yield break;
            string[] items = fields[2].Split(' ', StringSplitOptions.RemoveEmptyEntries);
            for (int i = 0; i + 2 < items.Length; i += 3)
            {
                if (items[i] != "-1")
                    yield return ItemIds.Unqualify(items[i]);
            }
        }

        private static IReadOnlyList<InstalledMod> ReadMods(IModRegistry registry)
        {
            return registry.GetAll()
                .Select(mod => mod.Manifest)
                .Select(m => new InstalledMod(m.UniqueID, m.Name, m.Version.ToString(), m.Author, UpdateKeys.NexusId(m.UpdateKeys)))
                .OrderBy(m => m.Name, StringComparer.OrdinalIgnoreCase)
                .ThenBy(m => m.Id, StringComparer.Ordinal)
                .ToList();
        }

        private static FarmerData ToFarmerData(Farmer farmer)
        {
            // 같은 상태는 늘 같게 직렬화되도록(지문도 같도록) 정렬한다.
            var fish = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int[]> pair in farmer.fishCaught.Pairs)
            {
                fish[ItemIds.Unqualify(pair.Key)] = pair.Value.Length > 0 ? pair.Value[0] : 0;
            }

            var friendships = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, Friendship> pair in farmer.friendshipData.Pairs)
            {
                friendships[pair.Key] = pair.Value.Points;
            }

            List<string> knownRecipes = farmer.cookingRecipes.Keys.OrderBy(name => name, StringComparer.Ordinal).ToList();

            var cooked = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int> pair in farmer.recipesCooked.Pairs)
            {
                cooked[ItemIds.Unqualify(pair.Key)] = pair.Value;
            }

            return new FarmerData(
                UniqueId: farmer.UniqueMultiplayerID,
                Name: farmer.Name,
                Host: farmer.IsMainPlayer,
                Money: farmer.Money,
                TotalMoneyEarned: farmer.totalMoneyEarned,
                FishCaught: fish,
                FriendshipPoints: friendships,
                CookingRecipesKnown: knownRecipes,
                RecipesCooked: cooked,
                Skills: ReadSkills(farmer),
                ItemsShipped: Sorted(farmer.basicShipped.Pairs, unqualify: true),
                CraftingRecipes: Sorted(farmer.craftingRecipes.Pairs, unqualify: false),
                MonstersKilled: Sorted(farmer.stats.specificMonstersKilled, unqualify: false),
                Professions: farmer.professions.OrderBy(id => id).ToList(),
                Achievements: farmer.achievements.OrderBy(id => id).ToList(),
                Powers: ReadPowers(farmer),
                QuestsCompleted: (int)Math.Min(farmer.stats.QuestsCompleted, int.MaxValue),
                Quests: ReadQuests(farmer),
                SecretNotes: farmer.secretNotesSeen.OrderBy(id => id).ToList(),
                Tools: ReadTools(farmer),
                MasteryExperience: (int)Math.Min(farmer.stats.Get("MasteryExp"), int.MaxValue));
        }

        /// <summary>도구 종류 → 전송 형식의 이름. 클린트가 업그레이드하는 것만.</summary>
        private static string? ToolKind(Tool tool)
        {
            return tool switch
            {
                StardewValley.Tools.Hoe => "hoe",
                StardewValley.Tools.Pickaxe => "pickaxe",
                StardewValley.Tools.Axe => "axe",
                StardewValley.Tools.WateringCan => "wateringCan",
                StardewValley.Tools.Pan => "pan",
                StardewValley.Tools.GenericTool when tool.ItemId.Contains("TrashCan") => "trashCan",
                _ => null,
            };
        }

        /// <summary>소지품의 도구와 클린트에게 맡긴 도구. 같은 도구가 여럿이면 가장 좋은 것.</summary>
        private static ToolsData ReadTools(Farmer farmer)
        {
            var levels = new Dictionary<string, int>();
            foreach (Item? item in farmer.Items)
            {
                if (item is not Tool tool || ToolKind(tool) is not string kind) continue;
                levels[kind] = levels.TryGetValue(kind, out int level) ? Math.Max(level, tool.UpgradeLevel) : tool.UpgradeLevel;
            }
            Tool? at = farmer.toolBeingUpgraded.Value;
            ToolUpgrade? upgrading = at != null && ToolKind(at) is string atKind
                ? new ToolUpgrade(atKind, at.UpgradeLevel, Math.Max(0, farmer.daysLeftForToolUpgrade.Value))
                : null;
            int? Get(string kind) => levels.TryGetValue(kind, out int level) ? level : null;
            return new ToolsData(Get("hoe"), Get("pickaxe"), Get("axe"), Get("wateringCan"), Get("pan"), farmer.trashCanLevel, upgrading);
        }

        /// <summary>일지(F)에 보이는 것과 같은 목록. 게임이 화면에 쓰는 방법으로 읽어서 글이 게임 언어로 나온다.</summary>
        private static IReadOnlyList<QuestData> ReadQuests(Farmer farmer)
        {
            var result = new List<QuestData>();
            void Add(Func<QuestData> read)
            {
                try
                {
                    result.Add(read());
                }
                catch (Exception)
                {
                    // 다른 모드가 넣은 퀘스트를 읽을 수 없다(그 모드를 지워서 글이 없는 경우도 있다). 이것 때문에 농장 전체가 동기화되지 않으면 안 되므로 이 퀘스트만 뺀다.
                }
            }

            // SpecialOrder.IsHidden은 이 컴퓨터의 플레이어만 확인하므로 쓰지 않는다.
            foreach (SpecialOrder order in farmer.team.specialOrders)
            {
                if (order.questState.Value != SpecialOrderStatus.Failed && order.participants.ContainsKey(farmer.UniqueMultiplayerID))
                {
                    Add(() => ToQuestData("special", order, order.objectives
                        .Select(o => o.ShouldShowProgress()
                            ? new QuestObjective(order.Parse(o.GetDescription()), o.GetCount(), o.GetMaxCount())
                            : new QuestObjective(order.Parse(o.GetDescription())))
                        .ToList()));
                }
            }
            foreach (Quest quest in farmer.questLog)
            {
                if (quest != null && !quest.destroy.Value && !quest.IsHidden())
                {
                    Add(() => ToQuestData(quest.dailyQuest.Value ? "daily" : "story", quest,
                        quest.GetObjectiveDescriptions().Select(text => new QuestObjective(text)).ToList()));
                }
            }
            return result;
        }

        /// <summary>다른 모드는 기한이 없는 특별 주문에 99999일 같은 큰 수를 쓴다.</summary>
        private const int NoDeadlineDays = 1000;

        private static QuestData ToQuestData(string kind, IQuest quest, IReadOnlyList<QuestObjective> objectives)
        {
            bool complete = quest.ShouldDisplayAsComplete();
            int reward = quest.GetMoneyReward();
            string title = quest.GetName();
            if (title.StartsWith("Strings\\", StringComparison.Ordinal))
                throw new InvalidOperationException("The mod that added this quest is not installed any more.");
            int? daysLeft = !complete && quest.IsTimedQuest() ? Math.Max(quest.GetDaysLeft(), 0) : null;
            return new QuestData(kind, title, quest.GetDescription(), objectives,
                DaysLeft: daysLeft < NoDeadlineDays ? daysLeft : null,
                MoneyReward: reward > 0 ? reward : null,
                Complete: complete);
        }

        /// <summary>기본 게임의 능력이 쓰는 조건. 모두 기록만 보므로 몇 번을 물어도 답이 같다.</summary>
        private static readonly string[] PowerConditions = { "PLAYER_HAS_MAIL ", "PLAYER_HAS_SEEN_EVENT ", "PLAYER_STAT " };

        /// <summary>
        /// 게임 메뉴의 "특별 아이템 및 능력"에서 얻은 것. 다른 모드가 넣은 능력은 조건에 무작위나 시각이 들어 있을 수 있고
        /// 사이트에서 보여 주지도 않으므로, 기본 게임이 쓰는 조건만 확인한다.
        /// </summary>
        private static IReadOnlyList<string> ReadPowers(Farmer farmer)
        {
            return DataLoader.Powers(Game1.content)
                .Where(p => p.Value?.UnlockedCondition is { } condition
                    && !condition.Contains(',')
                    && PowerConditions.Any(prefix => condition.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    && GameStateQuery.CheckConditions(condition, player: farmer))
                .Select(p => p.Key)
                .OrderBy(id => id, StringComparer.Ordinal)
                .ToList();
        }

        private static SortedDictionary<string, int> Sorted(IEnumerable<KeyValuePair<string, int>> pairs, bool unqualify)
        {
            var result = new SortedDictionary<string, int>(StringComparer.Ordinal);
            foreach (KeyValuePair<string, int> pair in pairs)
            {
                result[unqualify ? ItemIds.Unqualify(pair.Key) : pair.Key] = pair.Value;
            }
            return result;
        }

        /// <summary>
        /// 플레이어가 가진 아이템: 모든 농부의 소지품과 모든 보관 상자(냉장고, 헛간, 함께 쓰는 주니모 상자 포함).
        /// 접두사 없는 id → 품질별 개수(일반, 은, 금, 이리듐)로 담는다. 놓아둔 물건과 바닥의 아이템은
        /// 가진 것이 아니므로 뺀다.
        /// </summary>
        private static SortedDictionary<string, IReadOnlyList<int>> ReadItemsOwned()
        {
            var counts = new SortedDictionary<string, int[]>(StringComparer.Ordinal);
            var seen = new HashSet<object>(ReferenceEqualityComparer.Instance);

            void Add(IEnumerable<Item?> items)
            {
                if (!seen.Add(items)) return; // 예: 주니모 상자들은 보관함 하나를 함께 쓴다
                foreach (Item? item in items)
                {
                    if (item is not StardewValley.Object obj || !item.QualifiedItemId.StartsWith("(O)")) continue;
                    int[] perQuality = counts.TryGetValue(item.ItemId, out int[]? existing) ? existing : counts[item.ItemId] = new int[4];
                    perQuality[QualityIndex(obj.Quality)] += item.Stack;
                }
            }

            foreach (Farmer farmer in Game1.getAllFarmers())
                Add(farmer.Items);
            Utility.ForEachLocation(location =>
            {
                foreach (StardewValley.Object obj in location.objects.Values)
                {
                    if (obj is StardewValley.Objects.Chest { playerChest.Value: true } chest)
                        Add(chest.GetItemsForPlayer());
                }
                if (location is FarmHouse house && house.fridge.Value != null)
                    Add(house.fridge.Value.Items);
                if (location is IslandFarmHouse islandHouse && islandHouse.fridge.Value != null)
                    Add(islandHouse.fridge.Value.Items);
                return true;
            });

            var result = new SortedDictionary<string, IReadOnlyList<int>>(StringComparer.Ordinal);
            foreach ((string id, int[] perQuality) in counts)
                result[id] = perQuality;
            return result;
        }

        /// <summary>희귀한 허수아비 여덟 가지의 id.</summary>
        private static readonly string[] RarecrowIds = { "110", "113", "126", "136", "137", "138", "139", "140" };

        /// <summary>
        /// 모은 희귀한 허수아비: 어디든 세워 둔 것과 소지품·상자에 있는 것. 여덟 가지를 다 모으면 게임이 편지를 보내므로,
        /// 편지를 받았으면 그 뒤에 팔거나 버렸어도 전부 모은 것으로 본다.
        /// </summary>
        private static IReadOnlyList<string> ReadRarecrows()
        {
            if (Game1.getAllFarmers().Any(f => f.hasOrWillReceiveMail("RarecrowSociety")))
                return RarecrowIds;

            var found = new HashSet<string>(StringComparer.Ordinal);
            void Add(Item? item)
            {
                if (item is StardewValley.Object obj && obj.bigCraftable.Value) found.Add(obj.ItemId);
            }

            foreach (Farmer farmer in Game1.getAllFarmers())
            {
                foreach (Item? item in farmer.Items) Add(item);
            }
            Utility.ForEachLocation(location =>
            {
                foreach (StardewValley.Object obj in location.objects.Values)
                {
                    Add(obj);
                    if (obj is not StardewValley.Objects.Chest { playerChest.Value: true } chest) continue;
                    foreach (Item? item in chest.GetItemsForPlayer()) Add(item);
                }
                return true;
            });
            return RarecrowIds.Where(found.Contains).ToList();
        }

        private sealed record StoredItems(IReadOnlyDictionary<string, string> Names, IReadOnlyList<ItemStorage> Storages);

        /// <summary>
        /// ReadItemsOwned와 같은 아이템을 넣어 둔 곳마다 나눠 센다. 다른 모드의 아이템은 서버가 이름을 모르니
        /// 게임 언어로 된 이름도 함께 보낸다(기본 게임 아이템의 id는 대부분 숫자다).
        /// </summary>
        private static StoredItems ReadStorages()
        {
            var storages = new List<ItemStorage>();
            var names = new SortedDictionary<string, string>(StringComparer.Ordinal);
            var seen = new HashSet<object>(ReferenceEqualityComparer.Instance);

            void Add(string kind, string? place, Vector2? tile, string? color, string? name, IEnumerable<Item?> items)
            {
                if (!seen.Add(items)) return; // 주니모 상자들은 보관함 하나를 함께 쓴다
                var counts = new SortedDictionary<string, int>(StringComparer.Ordinal);
                foreach (Item? item in items)
                {
                    if (item is not StardewValley.Object || !item.QualifiedItemId.StartsWith("(O)")) continue;
                    counts[item.ItemId] = counts.GetValueOrDefault(item.ItemId) + item.Stack;
                    if (!item.ItemId.All(c => c is >= '0' and <= '9') && !string.IsNullOrWhiteSpace(item.DisplayName))
                        names[item.ItemId] = item.DisplayName;
                }
                if (counts.Count > 0)
                    storages.Add(new ItemStorage(kind, place, (int?)tile?.X, (int?)tile?.Y, color, name, counts));
            }

            foreach (Farmer farmer in Game1.getAllFarmers().OrderByDescending(f => f.IsMainPlayer).ThenBy(f => f.UniqueMultiplayerID))
                Add("inventory", null, null, null, farmer.Name, farmer.Items);
            Utility.ForEachLocation(location =>
            {
                string? place = string.IsNullOrWhiteSpace(location.DisplayName) ? null : location.DisplayName;
                if (location is FarmHouse house && house.fridge.Value != null)
                    Add("fridge", place, null, null, null, house.fridge.Value.Items);
                if (location is IslandFarmHouse islandHouse && islandHouse.fridge.Value != null)
                    Add("fridge", place, null, null, null, islandHouse.fridge.Value.Items);
                foreach ((Vector2 tile, StardewValley.Object obj) in location.objects.Pairs)
                {
                    if (obj is not StardewValley.Objects.Chest { playerChest.Value: true } chest) continue;
                    if (chest.SpecialChestType == StardewValley.Objects.Chest.SpecialChestTypes.JunimoChest)
                        Add("junimo", null, null, null, chest.DisplayName, chest.GetItemsForPlayer());
                    else
                        Add(chest.fridge.Value ? "fridge" : "chest", place, tile, ColorHex(chest.playerChoiceColor.Value), chest.DisplayName, chest.GetItemsForPlayer());
                }
                return true;
            });
            return new StoredItems(names, StorageOrder.Sort(storages));
        }

        /// <summary>색을 고르지 않은 상자는 검은색으로 되어 있다.</summary>
        private static string? ColorHex(Color color) =>
            color == Color.Black || color.A == 0 ? null : $"#{color.R:x2}{color.G:x2}{color.B:x2}";

        /// <summary>품질 0, 1, 2, 4 → 위치 0~3.</summary>
        private static int QualityIndex(int quality) => quality switch { >= 4 => 3, 2 => 2, 1 => 1, _ => 0 };

        /// <summary>마을 날씨(섬 날씨는 따로다)를 서버가 쓰는 이름으로 나타낸 것.</summary>
        private static string ReadWeather()
        {
            var weather = Game1.netWorldState.Value.GetWeatherForLocation("Default");
            if (weather.IsLightning) return "stormy";
            if (weather.IsRaining) return weather.IsGreenRain ? "greenRain" : "rainy";
            if (weather.IsSnowing) return "snowy";
            if (weather.IsDebrisWeather) return "windy";
            return "sunny";
        }

        /// <summary>기본 레벨(버프가 붙은 FarmingLevel 등의 속성이 아니라 net 필드).</summary>
        private static Skills ReadSkills(Farmer farmer)
        {
            Skill Read(int level, int skill) =>
                new(level, skill < farmer.experiencePoints.Length ? farmer.experiencePoints[skill] : 0);

            return new Skills(
                Farming: Read(farmer.farmingLevel.Value, Farmer.farmingSkill),
                Fishing: Read(farmer.fishingLevel.Value, Farmer.fishingSkill),
                Foraging: Read(farmer.foragingLevel.Value, Farmer.foragingSkill),
                Mining: Read(farmer.miningLevel.Value, Farmer.miningSkill),
                Combat: Read(farmer.combatLevel.Value, Farmer.combatSkill),
                Luck: Read(farmer.luckLevel.Value, Farmer.luckSkill));
        }

        private static IReadOnlyList<string> ReadMuseumDonations()
        {
            if (Game1.getLocationFromName(MuseumLocation) is not LibraryMuseum museum)
                return Array.Empty<string>();

            return museum.museumPieces.Values
                .Select(ItemIds.Unqualify)
                .Distinct(StringComparer.Ordinal)
                .OrderBy(id => id, StringComparer.Ordinal)
                .ToList();
        }
    }
}
