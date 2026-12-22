using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using ValleyLog.Sync;
using Xunit;

namespace ValleyLog.Tests
{
    public class SnapshotJsonTests
    {
        [Fact]
        public void SerializesInServerWireFormat()
        {
            using JsonDocument doc = JsonDocument.Parse(SnapshotJson.Serialize(Snapshots.Sample(fish: 3)));
            JsonElement root = doc.RootElement;

            Assert.Equal("2026-12-14T10:00:00+00:00", root.GetProperty("capturedAt").GetString());
            Assert.Equal("fall", root.GetProperty("date").GetProperty("season").GetString());
            JsonElement farmer = root.GetProperty("farmers")[0];
            Assert.Equal(-6029473862117289401L, farmer.GetProperty("uniqueId").GetInt64());
            Assert.True(farmer.GetProperty("host").GetBoolean());
            Assert.Equal(3, farmer.GetProperty("fishCaught").GetProperty("128").GetInt32());
            // 딕셔너리 키는 camelCase로 바꾸지 않는다.
            Assert.Equal(2125, farmer.GetProperty("friendshipPoints").GetProperty("Abigail").GetInt32());
            Assert.Equal("96", root.GetProperty("museumDonations")[0].GetString());
            Assert.Equal("4.3.2", root.GetProperty("smapiVersion").GetString());
            JsonElement mod = root.GetProperty("mods")[0];
            Assert.Equal("Pathoschild.LookupAnything", mod.GetProperty("id").GetString());
            Assert.Equal("Lookup Anything", mod.GetProperty("name").GetString());
            Assert.Equal("1.49.0", mod.GetProperty("version").GetString());
            Assert.Equal("VL-ABCD-2345", root.GetProperty("installId").GetString());
            Assert.Equal("Fried Egg", farmer.GetProperty("cookingRecipesKnown")[0].GetString());
            Assert.Equal(2, farmer.GetProperty("recipesCooked").GetProperty("194").GetInt32());
            Assert.Equal(6, farmer.GetProperty("skills").GetProperty("farming").GetProperty("level").GetInt32());
            JsonElement cc = root.GetProperty("communityCenter");
            Assert.StartsWith("Spring Crops/", cc.GetProperty("bundleData").GetProperty("Pantry/0").GetString());
            Assert.True(cc.GetProperty("bundleProgress").GetProperty("0")[0].GetBoolean());
            Assert.Equal("파스닙", cc.GetProperty("itemNames").GetProperty("24").GetString());
            Assert.False(cc.GetProperty("joja").GetBoolean());
            Assert.Equal(15, farmer.GetProperty("itemsShipped").GetProperty("24").GetInt32());
            Assert.Equal(3, farmer.GetProperty("craftingRecipes").GetProperty("Chest").GetInt32());
            Assert.Equal(65, farmer.GetProperty("monstersKilled").GetProperty("Green Slime").GetInt32());
            Assert.Equal("rainy", root.GetProperty("weather").GetString());
            Assert.Equal(1400, root.GetProperty("timeOfDay").GetInt32());
            Assert.Equal(2, root.GetProperty("itemsOwned").GetProperty("24")[2].GetInt32());
            Assert.Equal("Fir Wax", root.GetProperty("itemNames").GetProperty("FlashShifter.SVE_Fir_Wax").GetString());
            JsonElement chest = root.GetProperty("storages")[1];
            Assert.Equal("chest", chest.GetProperty("kind").GetString());
            Assert.Equal("농장", chest.GetProperty("place").GetString());
            Assert.Equal(12, chest.GetProperty("x").GetInt32());
            Assert.Equal("#ff0000", chest.GetProperty("color").GetString());
            Assert.Equal(5, chest.GetProperty("items").GetProperty("24").GetInt32());
            Assert.Equal(9, root.GetProperty("lostBooksFound").GetInt32());
            Assert.Equal(22, root.GetProperty("booksellerDays")[1].GetInt32());
            Assert.Equal("126", root.GetProperty("rarecrows")[1].GetString());
            JsonElement walnuts = root.GetProperty("goldenWalnuts");
            Assert.Equal(42, walnuts.GetProperty("found").GetInt32());
            Assert.Equal(7, walnuts.GetProperty("held").GetInt32());
            Assert.Equal(3, walnuts.GetProperty("limitedDrops").GetProperty("IslandFishing").GetInt32());
            Assert.Equal("GoldenCoconut", walnuts.GetProperty("collected")[1].GetString());
            Assert.Equal(5, farmer.GetProperty("professions")[1].GetInt32());
            Assert.Equal(24, farmer.GetProperty("achievements")[0].GetInt32());
            Assert.Equal("RustyKey", farmer.GetProperty("powers")[1].GetString());
            Assert.Equal(12, farmer.GetProperty("questsCompleted").GetInt32());
            Assert.Equal(1001, farmer.GetProperty("secretNotes")[1].GetInt32());
            Assert.Equal(12000, farmer.GetProperty("masteryExperience").GetInt32());
            JsonElement tools = farmer.GetProperty("tools");
            Assert.Equal(3, tools.GetProperty("pickaxe").GetInt32());
            Assert.Equal(JsonValueKind.Null, tools.GetProperty("axe").ValueKind);
            Assert.Equal(2, tools.GetProperty("trashCan").GetInt32());
            Assert.Equal("axe", tools.GetProperty("upgrading").GetProperty("tool").GetString());
            Assert.Equal(1, tools.GetProperty("upgrading").GetProperty("daysLeft").GetInt32());
            JsonElement order = farmer.GetProperty("quests")[0];
            Assert.Equal("special", order.GetProperty("kind").GetString());
            Assert.Equal(30, order.GetProperty("objectives")[0].GetProperty("count").GetInt32());
            Assert.Equal(5, order.GetProperty("daysLeft").GetInt32());
            Assert.True(farmer.GetProperty("quests")[1].GetProperty("complete").GetBoolean());
            JsonElement crop = root.GetProperty("crops")[0];
            Assert.Equal("472", crop.GetProperty("seedId").GetString());
            Assert.Equal(12, crop.GetProperty("tiles").GetInt32());
            Assert.Equal(2, crop.GetProperty("daysToHarvest").GetInt32());
            Assert.True(crop.GetProperty("watered").GetBoolean());
            JsonElement buildings = root.GetProperty("buildings");
            Assert.Equal(1, buildings.GetProperty("houseUpgradeLevel").GetInt32());
            Assert.Equal(2, buildings.GetProperty("farm")[1].GetProperty("upgradeDaysLeft").GetInt32());
            Assert.True(buildings.GetProperty("shortcuts").GetBoolean());
            Assert.True(root.GetProperty("unlockedAreas").GetProperty("desert").GetBoolean());
            Assert.False(root.GetProperty("unlockedAreas").GetProperty("island").GetBoolean());
        }

        [Fact]
        public void DropsOversizedBundles()
        {
            FarmSnapshot sample = Snapshots.Sample(fish: 1);
            var cc = sample.CommunityCenter!;
            var bundles = new Dictionary<string, string>(cc.BundleData) { ["Pantry/99"] = "Huge/" + new string('x', 3000) };
            var names = new Dictionary<string, string>(cc.ItemNames) { ["24"] = new string('a', 150) };

            CommunityCenterData limited = SnapshotLimits.Apply(sample with
            {
                CommunityCenter = cc with { BundleData = bundles, ItemNames = names },
            }).CommunityCenter!;

            Assert.False(limited.BundleData.ContainsKey("Pantry/99"));
            Assert.True(limited.BundleData.ContainsKey("Pantry/0"));
            Assert.Equal(SnapshotLimits.MaxNameLength, limited.ItemNames["24"].Length);
        }

        [Fact]
        public void OmittedModListSerializesAsNull()
        {
            using JsonDocument doc = JsonDocument.Parse(SnapshotJson.Serialize(Snapshots.Sample(fish: 1) with { Mods = null }));
            Assert.Equal(JsonValueKind.Null, doc.RootElement.GetProperty("mods").ValueKind);
        }

        [Fact]
        public void FingerprintIgnoresCaptureTimeButNotState()
        {
            FarmSnapshot a = Snapshots.Sample(fish: 1);
            FarmSnapshot later = a with { CapturedAt = a.CapturedAt!.Value.AddMinutes(5) };
            FarmSnapshot changed = Snapshots.Sample(fish: 2);

            Assert.Equal(SnapshotJson.Fingerprint(a), SnapshotJson.Fingerprint(later));
            Assert.NotEqual(SnapshotJson.Fingerprint(a), SnapshotJson.Fingerprint(changed));
        }

        [Theory]
        [InlineData("(O)128", "128")]
        [InlineData("128", "128")]
        [InlineData("Goby", "Goby")]
        [InlineData("(O)Goby", "Goby")]
        [InlineData("(BC)12", "(BC)12")]
        public void UnqualifiesObjectIds(string input, string expected)
        {
            Assert.Equal(expected, ItemIds.Unqualify(input));
        }
    }

    public class SynchronizerTests
    {
        private static readonly DateTime Now = new(2026, 12, 14, 10, 0, 0, DateTimeKind.Utc);

        [Fact]
        public async Task SkipsUnchangedStateUnlessForced()
        {
            var sender = new FakeSender();
            var sync = new Synchronizer(sender);

            await sync.TrySync(Snapshots.Sample(fish: 1), force: false, Now)!;
            Assert.Null(sync.TrySync(Snapshots.Sample(fish: 1), force: false, Now));
            await sync.TrySync(Snapshots.Sample(fish: 2), force: false, Now)!;
            await sync.TrySync(Snapshots.Sample(fish: 2), force: true, Now)!;

            Assert.Equal(3, sender.Calls);
        }

        [Fact]
        public async Task AllowsOnlyOneRequestInFlight()
        {
            var sender = new FakeSender { Gate = new TaskCompletionSource<bool>() };
            var sync = new Synchronizer(sender);

            Task first = sync.TrySync(Snapshots.Sample(fish: 1), force: true, Now)!;
            Assert.Null(sync.TrySync(Snapshots.Sample(fish: 2), force: true, Now));

            sender.Gate.SetResult(true);
            await first;
            Assert.Equal(1, sender.Calls);
        }

        [Fact]
        public async Task BacksOffAfterTransientFailureButForceStillSends()
        {
            var sender = new FakeSender { Failure = SyncFailure.Transient };
            var sync = new Synchronizer(sender);
            SyncResult? result = null;
            sync.Completed += r => result = r;

            await sync.TrySync(Snapshots.Sample(fish: 1), force: false, Now)!;
            Assert.False(result!.Success);
            Assert.Null(sync.TrySync(Snapshots.Sample(fish: 2), force: false, DateTime.UtcNow));

            sender.Failure = null;
            await sync.TrySync(Snapshots.Sample(fish: 2), force: true, DateTime.UtcNow)!;
            Assert.True(result!.Success);
            Assert.NotNull(sync.LastSuccessUtc);
        }

        [Fact]
        public async Task PausesWhenTokenIsRejectedUntilResumed()
        {
            var sender = new FakeSender { Failure = SyncFailure.Unauthorized };
            var sync = new Synchronizer(sender);

            await sync.TrySync(Snapshots.Sample(fish: 1), force: true, Now)!;
            Assert.True(sync.Paused);
            Assert.Null(sync.TrySync(Snapshots.Sample(fish: 1), force: true, Now));

            sync.Resume();
            sender.Failure = null;
            await sync.TrySync(Snapshots.Sample(fish: 1), force: true, Now)!;
            Assert.Equal(2, sender.Calls);
        }

        private sealed class FakeSender : ISnapshotSender
        {
            private int calls;
            public int Calls => calls;
            public SyncFailure? Failure { get; set; }
            public TaskCompletionSource<bool>? Gate { get; set; }

            public async Task<bool> SendAsync(string snapshotJson)
            {
                Interlocked.Increment(ref calls);
                if (Gate != null) await Gate.Task;
                if (Failure is SyncFailure f) throw new SyncException(f, f.ToString());
                return true;
            }
        }
    }

    public class SyncClientTests
    {
        [Fact]
        public async Task SendsBearerTokenToSnapshotEndpoint()
        {
            HttpRequestMessage? seen = null;
            var handler = new StubHandler(req =>
            {
                seen = req;
                return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("{\"applied\":true}") };
            });
            var client = new SyncClient("https://example.test/", "vl_abc", handler);

            Assert.True(await client.SendAsync("{}"));
            Assert.Equal(HttpMethod.Put, seen!.Method);
            Assert.Equal("https://example.test/api/ingest/snapshot", seen.RequestUri!.ToString());
            Assert.Equal("Bearer vl_abc", seen.Headers.Authorization!.ToString());
        }

        [Theory]
        [InlineData(HttpStatusCode.Unauthorized, SyncFailure.Unauthorized)]
        [InlineData(HttpStatusCode.BadRequest, SyncFailure.Rejected)]
        [InlineData(HttpStatusCode.BadGateway, SyncFailure.Transient)]
        public async Task MapsErrorStatuses(HttpStatusCode status, SyncFailure expected)
        {
            var client = new SyncClient("https://example.test", "vl_abc", new StubHandler(_ => new HttpResponseMessage(status)));
            var e = await Assert.ThrowsAsync<SyncException>(() => client.SendAsync("{}"));
            Assert.Equal(expected, e.Failure);
        }

        [Fact]
        public async Task NetworkErrorsAreTransient()
        {
            var client = new SyncClient("https://example.test", "vl_abc", new StubHandler(_ => throw new HttpRequestException("down")));
            var e = await Assert.ThrowsAsync<SyncException>(() => client.SendAsync("{}"));
            Assert.Equal(SyncFailure.Transient, e.Failure);
        }

        [Theory]
        [InlineData("")]
        [InlineData("not a url")]
        [InlineData("ftp://example.test")]
        public void RejectsInvalidServerUrl(string url)
        {
            Assert.Throws<ArgumentException>(() => new SyncClient(url, "vl_abc"));
        }

        [Fact]
        public async Task GetsOwnerCodeWithTheToken()
        {
            HttpRequestMessage? seen = null;
            var client = new SyncClient("https://example.test", "vl_abc", new StubHandler(req =>
            {
                seen = req;
                return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("{\"code\":\"abc-_1\"}") };
            }));

            Assert.Equal("abc-_1", await client.GetOwnerCodeAsync());
            Assert.Equal(HttpMethod.Post, seen!.Method);
            Assert.Equal("https://example.test/api/ingest/owner-code", seen.RequestUri!.ToString());
            Assert.Equal("Bearer vl_abc", seen.Headers.Authorization!.ToString());
        }

        [Fact]
        public async Task OwnerCodeIsOptional()
        {
            Func<HttpRequestMessage, HttpResponseMessage>[] failures =
            {
                _ => new HttpResponseMessage(HttpStatusCode.NotFound), // 코드를 모르는 서버
                _ => new HttpResponseMessage(HttpStatusCode.Unauthorized),
                _ => new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("<html>") },
                _ => new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent("{}") },
                _ => throw new HttpRequestException("down"),
            };
            foreach (var failure in failures)
                Assert.Null(await new SyncClient("https://example.test", "vl_abc", new StubHandler(failure)).GetOwnerCodeAsync());
        }

        [Fact]
        public async Task SendsPhotoWithItsDate()
        {
            HttpRequestMessage? seen = null;
            byte[]? body = null;
            var client = new SyncClient("https://example.test", "vl_abc", new StubHandler(req =>
            {
                seen = req;
                body = req.Content!.ReadAsByteArrayAsync().Result;
                return new HttpResponseMessage(HttpStatusCode.NoContent);
            }));

            Assert.Equal("sent.", await client.SendPhotoAsync(new byte[] { 1, 2, 3 }, new GameDate(2, "fall", 26)));
            Assert.Equal(HttpMethod.Put, seen!.Method);
            Assert.Equal("https://example.test/api/ingest/photo?year=2&season=fall&day=26", seen.RequestUri!.ToString());
            Assert.Equal("Bearer vl_abc", seen.Headers.Authorization!.ToString());
            Assert.Equal("image/jpeg", seen.Content!.Headers.ContentType!.ToString());
            Assert.Equal(new byte[] { 1, 2, 3 }, body);
        }

        [Fact]
        public async Task PhotoIsOptional()
        {
            Func<HttpRequestMessage, HttpResponseMessage>[] failures =
            {
                _ => new HttpResponseMessage(HttpStatusCode.NotFound), // 사진을 모르는 서버
                _ => new HttpResponseMessage(HttpStatusCode.Conflict), // 주인이 껐다
                _ => throw new HttpRequestException("down"),
            };
            foreach (var failure in failures)
            {
                var client = new SyncClient("https://example.test", "vl_abc", new StubHandler(failure));
                Assert.StartsWith("not ", await client.SendPhotoAsync(new byte[] { 1 }, new GameDate(1, "spring", 1)));
            }
        }

        [Fact]
        public async Task SendsErrorReports()
        {
            HttpRequestMessage? seen = null;
            string? body = null;
            var client = new SyncClient("https://example.test", "vl_abc", new StubHandler(req =>
            {
                seen = req;
                body = req.Content!.ReadAsStringAsync().Result;
                return new HttpResponseMessage(HttpStatusCode.NoContent);
            }));
            var report = new ErrorReport("System.Exception", "m", "s", "1.9.0", "4.1.0", "1.6.15", "Windows");

            Assert.Equal("sent.", await client.SendErrorAsync(report));
            Assert.Equal(HttpMethod.Post, seen!.Method);
            Assert.Equal("https://example.test/api/ingest/errors", seen.RequestUri!.ToString());
            Assert.Equal("Bearer vl_abc", seen.Headers.Authorization!.ToString());
            Assert.Equal("{\"type\":\"System.Exception\",\"message\":\"m\",\"stack\":\"s\",\"modVersion\":\"1.9.0\",\"smapiVersion\":\"4.1.0\",\"gameVersion\":\"1.6.15\",\"os\":\"Windows\"}", body);

            var offline = new SyncClient("https://example.test", "vl_abc", new StubHandler(_ => throw new HttpRequestException("down")));
            Assert.StartsWith("not ", await offline.SendErrorAsync(report));
        }

        /// <summary>VALLEYLOG_IT_URL과 VALLEYLOG_IT_TOKEN이 설정되면 실제 서버를 상대로 실행한다.</summary>
        [Fact]
        public async Task LiveServerAcceptsSnapshot()
        {
            string? url = Environment.GetEnvironmentVariable("VALLEYLOG_IT_URL");
            string? token = Environment.GetEnvironmentVariable("VALLEYLOG_IT_TOKEN");
            if (url == null || token == null) return;

            var client = new SyncClient(url, token);
            Assert.True(await client.SendAsync(SnapshotJson.Serialize(Snapshots.Sample(fish: 4) with { CapturedAt = DateTimeOffset.UtcNow })));
        }

        private sealed class StubHandler : HttpMessageHandler
        {
            private readonly Func<HttpRequestMessage, HttpResponseMessage> respond;
            public StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) => this.respond = respond;

            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
                => Task.FromResult(respond(request));
        }
    }

    public class DashboardUrlTests
    {
        private const string Farm = "0b5cbd6e-3a52-4a41-9d0a-6a52f1c9a001";

        [Fact]
        public void PutsTheCodeBehindTheHash()
        {
            Assert.Equal($"https://example.test/farms/{Farm}", DashboardUrl.Build("https://example.test", Farm));
            Assert.Equal($"https://example.test/farms/{Farm}", DashboardUrl.Build(" https://example.test/ ", $" {Farm} ", ""));
            Assert.Equal($"https://example.test/farms/{Farm}#owner=a-_1", DashboardUrl.Build("https://example.test", Farm, "a-_1"));
        }

        [Theory]
        [InlineData("https://example.test", "")]
        [InlineData("https://example.test", null)]
        [InlineData("https://example.test", "../admin")]
        [InlineData("", Farm)]
        [InlineData(null, Farm)]
        [InlineData("file:///C:/Windows", Farm)]
        [InlineData("calc.exe", Farm)]
        public void OpensOnlyFarmsOnTheWeb(string? server, string? farm)
        {
            Assert.Null(DashboardUrl.Build(server, farm));
        }
    }

    public class SnapshotLimitsTests
    {
        [Fact]
        public void ShortensQuestsFromOtherMods()
        {
            FarmSnapshot sample = Snapshots.Sample(fish: 1);
            var objective = new QuestObjective(new string('o', SnapshotLimits.MaxQuestObjectiveLength + 1));
            var quest = new QuestData("story", new string('t', SnapshotLimits.MaxQuestTitleLength + 1), new string('d', SnapshotLimits.MaxQuestDescriptionLength + 1),
                Enumerable.Repeat(objective, SnapshotLimits.MaxQuestObjectives + 1).Append(new QuestObjective(" ")).ToArray());
            FarmerData limited = SnapshotLimits.Apply(sample with
            {
                Farmers = new[] { sample.Farmers[0] with { Quests = Enumerable.Repeat(quest, SnapshotLimits.MaxQuests).Prepend(quest with { Title = "" }).ToArray() } },
            }).Farmers[0];

            Assert.Equal(SnapshotLimits.MaxQuests, limited.Quests!.Count);
            Assert.Equal(SnapshotLimits.MaxQuestTitleLength, limited.Quests[0].Title.Length);
            Assert.Equal(SnapshotLimits.MaxQuestDescriptionLength, limited.Quests[0].Description!.Length);
            Assert.Equal(SnapshotLimits.MaxQuestObjectives, limited.Quests[0].Objectives.Count);
            Assert.Equal(SnapshotLimits.MaxQuestObjectiveLength, limited.Quests[0].Objectives[0].Text.Length);
        }

        [Fact]
        public void LimitsStorages()
        {
            string longId = new string('x', SnapshotLimits.MaxKeyLength + 1);
            ItemStorage chest = new("chest", new string('p', 150), 1, 2, "red", null,
                new SortedDictionary<string, int>(StringComparer.Ordinal) { ["24"] = 3, ["0"] = 0, [longId] = 1 });
            ItemStorage empty = new("chest", "농장", 3, 4, null, null, new SortedDictionary<string, int>(StringComparer.Ordinal) { ["24"] = 0 });
            FarmSnapshot limited = SnapshotLimits.Apply(Snapshots.Sample(fish: 1) with
            {
                Storages = new[] { chest, empty }.Concat(Enumerable.Repeat(chest with { Color = "#00ff00" }, SnapshotLimits.MaxStorages)).ToList(),
                ItemNames = new SortedDictionary<string, string>(StringComparer.Ordinal) { ["A.B_C"] = new string('n', 150), [longId] = "x", ["D.E_F"] = " " },
            });

            Assert.Equal(SnapshotLimits.MaxStorages, limited.Storages!.Count);
            ItemStorage first = limited.Storages[0];
            Assert.Equal(new[] { "24" }, first.Items.Keys);
            Assert.Null(first.Color);
            Assert.Equal(SnapshotLimits.MaxNameLength, first.Place!.Length);
            Assert.Equal("#00ff00", limited.Storages[1].Color);
            Assert.Equal(new[] { "A.B_C" }, limited.ItemNames!.Keys);
            Assert.Equal(SnapshotLimits.MaxNameLength, limited.ItemNames["A.B_C"].Length);
        }

        [Fact]
        public void LimitsModCrops()
        {
            ModCrop cucumber = new("SVE_Cucumber_Seed", new string('n', 150), "SVE_Cucumber", new[] { "spring" }, new[] { 1, 2, 2, 2 },
                0, 1, 1, 0, 70, "vegetable", false, false,
                new SortedDictionary<string, int>(StringComparer.Ordinal) { ["Joja"] = 63, ["Free"] = -1 });
            FarmSnapshot limited = SnapshotLimits.Apply(Snapshots.Sample(fish: 1) with
            {
                ModCrops = new[]
                {
                    cucumber,
                    cucumber with { Id = "NoSeasons", Seasons = Array.Empty<string>() },
                    cucumber with { Id = "Negative", PhaseDays = new[] { -1 } },
                    cucumber with { Id = "FewerThanMin", HarvestMin = 3, HarvestMax = 2 },
                }.Concat(Enumerable.Repeat(cucumber, SnapshotLimits.MaxModCrops)).ToList(),
            });

            Assert.Equal(SnapshotLimits.MaxModCrops, limited.ModCrops!.Count);
            ModCrop first = limited.ModCrops[0];
            Assert.Equal(SnapshotLimits.MaxNameLength, first.Name.Length);
            Assert.Equal(new[] { "Joja" }, first.SeedPrices.Keys);
            Assert.All(limited.ModCrops, c => Assert.Equal("SVE_Cucumber_Seed", c.Id));
        }

        [Fact]
        public void LimitsModVillagers()
        {
            FarmSnapshot limited = SnapshotLimits.Apply(Snapshots.Sample(fish: 1) with
            {
                ModVillagers = new Dictionary<string, ModVillager>
                {
                    ["Sophia"] = new(new string('n', 150), true),
                    ["Lance"] = new("랜스", false),
                    ["Blank"] = new(" ", false),
                    [new string('k', 100)] = new("Long", false),
                },
            });

            Assert.Equal(new[] { "Lance", "Sophia" }, limited.ModVillagers!.Keys);
            Assert.Equal(SnapshotLimits.MaxNameLength, limited.ModVillagers["Sophia"].Name.Length);
            Assert.True(limited.ModVillagers["Sophia"].Datable);
        }

        [Fact]
        public void SortsStoragesTheSameWayEveryTime()
        {
            ItemStorage S(string kind, string? place, int? x, int? y, string? name = null) =>
                new(kind, place, x, y, null, name, new SortedDictionary<string, int>(StringComparer.Ordinal) { ["24"] = 1 });

            IReadOnlyList<ItemStorage> sorted = StorageOrder.Sort(new[]
            {
                S("chest", "헛간", 1, 1), S("chest", "농장", 5, 2), S("inventory", null, null, null, "호스트"), S("chest", "농장", 9, 1),
                S("junimo", null, null, null), S("fridge", "농가", null, null), S("inventory", null, null, null, "일꾼"), S("something", "농장", 0, 0),
            });

            Assert.Equal(new[] { "호스트", "일꾼" }, sorted.Take(2).Select(s => s.Name));
            Assert.Equal(new[] { "fridge", "junimo" }, sorted.Skip(2).Take(2).Select(s => s.Kind));
            Assert.Equal(new[] { ("농장", 9), ("농장", 5), ("헛간", 1) }, sorted.Skip(4).Take(3).Select(s => (s.Place!, s.X!.Value)));
            Assert.Equal("something", sorted[^1].Kind);
        }

        [Fact]
        public void LeavesValidSnapshotUnchanged()
        {
            FarmSnapshot sample = Snapshots.Sample(fish: 2);
            Assert.Equal(SnapshotJson.Serialize(sample), SnapshotJson.Serialize(SnapshotLimits.Apply(sample)));
        }

        [Fact]
        public void DropsEntriesTheServerWouldReject()
        {
            string longId = new string('x', SnapshotLimits.MaxKeyLength + 1);
            FarmSnapshot sample = Snapshots.Sample(fish: 2);
            FarmerData farmer = sample.Farmers[0] with
            {
                FishCaught = new SortedDictionary<string, int>(StringComparer.Ordinal) { ["128"] = 2, [longId] = 1 },
                FriendshipPoints = new SortedDictionary<string, int>(StringComparer.Ordinal) { ["Abigail"] = 10, [longId] = 5 },
                RecipesCooked = new SortedDictionary<string, int>(StringComparer.Ordinal) { ["194"] = 1, [longId] = 1 },
                CookingRecipesKnown = new[] { "Fried Egg", new string('r', SnapshotLimits.MaxRecipeNameLength + 1) },
                Powers = new[] { longId, "RustyKey" },
                MasteryExperience = -5,
            };
            FarmSnapshot limited = SnapshotLimits.Apply(sample with
            {
                Farmers = new[] { farmer },
                MuseumDonations = new[] { "96", longId, " " },
                LostBooksFound = -3,
                Rarecrows = new[] { longId, "110" },
                Mods = new[]
                {
                    new InstalledMod("A.Mod", new string('n', 300), new string('1', 80), null, 1915),
                    new InstalledMod(new string('i', 201), "Too long id", "1.0.0", null),
                },
            });

            FarmerData f = limited.Farmers[0];
            Assert.Equal(new[] { "128" }, f.FishCaught.Keys);
            Assert.Equal(new[] { "Abigail" }, f.FriendshipPoints.Keys);
            Assert.Equal(new[] { "194" }, f.RecipesCooked!.Keys);
            Assert.Equal(new[] { "Fried Egg" }, f.CookingRecipesKnown);
            Assert.Equal(new[] { "96" }, limited.MuseumDonations);
            Assert.Equal(0, limited.LostBooksFound);
            Assert.Equal(new[] { "110" }, limited.Rarecrows);
            Assert.Equal(0, f.MasteryExperience);
            InstalledMod mod = Assert.Single(limited.Mods!);
            Assert.Equal(SnapshotLimits.MaxModTextLength, mod.Name.Length);
            Assert.Equal(SnapshotLimits.MaxModVersionLength, mod.Version.Length);
            Assert.Equal(1915, mod.NexusId);
        }

        [Fact]
        public void CapsFarmerCountAndText()
        {
            FarmSnapshot sample = Snapshots.Sample(fish: 1);
            FarmerData farmer = sample.Farmers[0] with { Name = new string('a', 150) };
            FarmSnapshot limited = SnapshotLimits.Apply(sample with
            {
                FarmName = new string('f', 150),
                Farmers = Enumerable.Repeat(farmer, 20).ToList(),
            });

            Assert.Equal(SnapshotLimits.MaxFarmers, limited.Farmers.Count);
            Assert.Equal(SnapshotLimits.MaxNameLength, limited.Farmers[0].Name.Length);
            Assert.Equal(SnapshotLimits.MaxNameLength, limited.FarmName!.Length);
        }
    }

    public class CropTilesTests
    {
        private static readonly int[] Parsnip = { 1, 1, 1, 1, 99999 };

        [Theory]
        [InlineData(0, 0, false, 4)] // 방금 심음
        [InlineData(1, 1, false, 2)] // 2단계의 하루째: 이 단계의 마지막 날과 남은 두 단계
        [InlineData(4, 0, false, 0)] // 다 자람
        [InlineData(4, 3, true, 3)]  // 수확했고 3일 뒤 다시 열림
        [InlineData(4, 0, true, 0)]  // 다시 열림
        public void CountsDaysToHarvest(int phase, int day, bool fullyGrown, int expected)
        {
            Assert.Equal(expected, CropTiles.DaysToHarvest(Parsnip, phase, day, fullyGrown, dead: false));
        }

        [Fact]
        public void DeadCropsHaveNoHarvest()
        {
            Assert.Null(CropTiles.DaysToHarvest(Parsnip, 2, 0, false, dead: true));
        }

        [Fact]
        public void GroupsEqualTiles()
        {
            PlantedCrop Tile(string seed, int days, bool watered) =>
                new("Farm", seed, "24", "파스닙", 35, 1, days, 0, "368", watered, false);

            IReadOnlyList<PlantedCrop> groups = CropTiles.Group(new[]
            {
                Tile("472", 2, true), Tile("472", 2, true), Tile("472", 2, false), Tile("472", 1, true), Tile("472", 2, true),
            });

            Assert.Equal(new[] { (1, true, 1), (2, false, 1), (2, true, 3) },
                groups.Select(g => (g.DaysToHarvest ?? -1, g.Watered, g.Tiles)));
        }

        [Theory]
        [InlineData(5, false, 0)]     // 자라는 중
        [InlineData(-111, false, 0)]
        [InlineData(-112, false, 1)]  // 다 자란 지 1년: 은
        [InlineData(-224, false, 2)]
        [InlineData(-336, false, 3)]  // 3년: 이리듐
        [InlineData(-900, false, 3)]
        [InlineData(-400, true, 0)]   // 벼락을 맞았다
        public void RaisesFruitQualityEveryYear(int daysUntilMature, bool struck, int expected)
        {
            Assert.Equal(expected, CropTiles.FruitQuality(daysUntilMature, struck));
        }

        [Fact]
        public void GroupsEqualTreesAndGiantCrops()
        {
            PlantedFruitTree Tree(string id, int days, int fruits) => new("Farm", id, "638", "체리", 80, 1, days, fruits, 0);

            IReadOnlyList<PlantedFruitTree> trees = CropTiles.GroupTrees(new[] { Tree("628", 0, 3), Tree("628", 0, 3), Tree("628", 10, 0), Tree("628", 0, 1) });
            Assert.Equal(new[] { (0, 3, 2), (0, 1, 1), (10, 0, 1) }, trees.Select(t => (t.DaysToMature, t.Fruits, t.Trees)));

            IReadOnlyList<GiantCropGroup> giants = CropTiles.GroupGiantCrops(new[]
            {
                new GiantCropGroup("Farm", "Pumpkin", "276", 1), new GiantCropGroup("Farm", "Cauliflower", "190", 1), new GiantCropGroup("Farm", "Pumpkin", "276", 1),
            });
            Assert.Equal(new[] { ("Cauliflower", 1), ("Pumpkin", 2) }, giants.Select(g => (g.CropId, g.Count)));
        }
    }

    internal static class Snapshots
    {
        public static FarmSnapshot Sample(int fish)
        {
            var farmer = new FarmerData(
                UniqueId: -6029473862117289401L,
                Name: "Hana",
                Host: true,
                Money: 12500,
                TotalMoneyEarned: 480000,
                FishCaught: new SortedDictionary<string, int>(StringComparer.Ordinal) { ["128"] = fish, ["Goby"] = 1 },
                FriendshipPoints: new SortedDictionary<string, int>(StringComparer.Ordinal) { ["Abigail"] = 2125 },
                CookingRecipesKnown: new[] { "Fried Egg", "Omelet" },
                RecipesCooked: new SortedDictionary<string, int>(StringComparer.Ordinal) { ["194"] = 2 },
                Skills: new Skills(
                    Farming: new Skill(6, 4500), Fishing: new Skill(3, 900), Foraging: new Skill(2, 400),
                    Mining: new Skill(4, 1500), Combat: new Skill(1, 150), Luck: new Skill(0, 0)),
                ItemsShipped: new SortedDictionary<string, int>(StringComparer.Ordinal) { ["24"] = 15 },
                CraftingRecipes: new SortedDictionary<string, int>(StringComparer.Ordinal) { ["Chest"] = 3, ["Sprinkler"] = 0 },
                MonstersKilled: new SortedDictionary<string, int>(StringComparer.Ordinal) { ["Green Slime"] = 65 },
                Professions: new[] { 1, 5 },
                Achievements: new[] { 24 },
                Powers: new[] { "Book_Void", "RustyKey" },
                QuestsCompleted: 12,
                Quests: new[]
                {
                    new QuestData("special", "로빈의 특별 주문", "나무가 필요해요.", new[] { new QuestObjective("나무 모으기", 30, 100) }, DaysLeft: 5, MoneyReward: 2000),
                    new QuestData("story", "목마른 팸", null, new[] { new QuestObjective("팸에게 페일 에일 가져다주기.") }, Complete: true),
                },
                SecretNotes: new[] { 10, 1001 },
                Tools: new ToolsData(0, 3, null, 1, null, 2, new ToolUpgrade("axe", 2, 1)),
                MasteryExperience: 12000);
            return new FarmSnapshot(
                CapturedAt: new DateTimeOffset(2026, 12, 14, 10, 0, 0, TimeSpan.Zero),
                GameVersion: "1.6.15",
                FarmName: "Moonlight",
                Date: new GameDate(2, "fall", 17),
                Farmers: new[] { farmer },
                MuseumDonations: new[] { "96", "578" },
                SmapiVersion: "4.3.2",
                Mods: new[]
                {
                    new InstalledMod("Pathoschild.LookupAnything", "Lookup Anything", "1.49.0", "Pathoschild"),
                    new InstalledMod("ValleyLog.Sync", "Valley Log", "1.0.0", "Valley Log"),
                },
                InstallId: "VL-ABCD-2345",
                CommunityCenter: new CommunityCenterData(
                    BundleData: new SortedDictionary<string, string>(StringComparer.Ordinal)
                    {
                        ["Pantry/0"] = "Spring Crops/O 465 20/24 1 0 188 1 0 190 1 0 192 1 0/0///Spring Crops",
                        ["Vault/23"] = "2,500g/O 220 3/-1 2500 2500/4///2,500g",
                    },
                    BundleProgress: new SortedDictionary<string, IReadOnlyList<bool>>(StringComparer.Ordinal)
                    {
                        ["0"] = new[] { true, false, true, false },
                        ["23"] = new[] { false },
                    },
                    ItemNames: new SortedDictionary<string, string>(StringComparer.Ordinal) { ["24"] = "파스닙" },
                    Joja: false),
                Weather: "rainy",
                TimeOfDay: 1400,
                ItemsOwned: new SortedDictionary<string, IReadOnlyList<int>>(StringComparer.Ordinal) { ["24"] = new[] { 3, 0, 2, 0 } },
                GoldenWalnuts: new GoldenWalnutData(42, 7, new SortedDictionary<string, int>(StringComparer.Ordinal) { ["IslandFishing"] = 3 },
                    new[] { "Bush_IslandEast_17_37", "GoldenCoconut" }),
                Crops: new[] { new PlantedCrop("Farm", "472", "24", "파스닙", 35, 12, 2, 0, "368", true, false) },
                Buildings: new BuildingsData(1, null, new[] { new FarmBuilding("Coop"), new FarmBuilding("Barn", UpgradeDaysLeft: 2) },
                    PamHouse: false, Shortcuts: true),
                UnlockedAreas: new UnlockedAreas(Desert: true, Island: false),
                ItemNames: new SortedDictionary<string, string>(StringComparer.Ordinal) { ["FlashShifter.SVE_Fir_Wax"] = "Fir Wax" },
                Storages: new[]
                {
                    new ItemStorage("inventory", null, null, null, null, "농부",
                        new SortedDictionary<string, int>(StringComparer.Ordinal) { ["24"] = 3 }),
                    new ItemStorage("chest", "농장", 12, 5, "#ff0000", "상자",
                        new SortedDictionary<string, int>(StringComparer.Ordinal) { ["24"] = 5 }),
                },
                LostBooksFound: 9,
                BooksellerDays: new[] { 11, 22 },
                Rarecrows: new[] { "110", "126" });
        }
    }
}
