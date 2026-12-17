using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using StardewModdingAPI;
using StardewModdingAPI.Events;
using StardewValley;
using ValleyLog.Sync;

namespace ValleyLog
{
    /// <summary>
    /// 세이브를 열 때, 하루가 시작될 때, 저장한 뒤, 그리고 플레이 중 몇 초마다 바뀐 것이 있으면 농장 상태를
    /// Valley Log로 보낸다. 모든 농부의 데이터를 가진 호스트만 보내고, 농장이 연결된 세이브
    /// (<see cref="ModConfig.SaveId"/>)만 보내므로 다른 세이브가 덮어쓰지 않는다.
    /// </summary>
    internal sealed class ModEntry : Mod
    {
        private ModConfig config = new();
        private Synchronizer? synchronizer;
        private SyncClient? client;
        private FarmPhotographer? photographer;
        private readonly ErrorFilter errorFilter = new();
        private readonly ConcurrentQueue<SyncResult> results = new();
        private int secondsUntilCheck;
        private bool announcedConnection;
        /// <summary>이 세이브가 연결된 뒤 대시보드를 열지 물을 차례다.</summary>
        private bool readyToAsk;
        private volatile bool openingDashboard;
        private bool warnedFarmhand;
        private bool warnedOtherSave;

        public override void Entry(IModHelper helper)
        {
            config = helper.ReadConfig<ModConfig>();
            synchronizer = CreateSynchronizer();
            if (synchronizer != null && config.SendFarmPhoto)
                photographer = new FarmPhotographer(helper.Reflection, Monitor, SendPhoto, ReportError);

            helper.Events.GameLoop.SaveLoaded += (_, _) => Sync(force: true);
            helper.Events.GameLoop.DayStarted += (_, _) => Sync(force: true);
            helper.Events.GameLoop.Saved += (_, _) => Sync(force: true);
            helper.Events.GameLoop.ReturnedToTitle += (_, _) =>
            {
                warnedFarmhand = false;
                warnedOtherSave = false;
                readyToAsk = false;
                photographer?.Cancel();
            };
            helper.Events.GameLoop.OneSecondUpdateTicked += OnOneSecondUpdateTicked;
            helper.Events.GameLoop.UpdateTicked += (_, _) =>
            {
                if (Context.IsMainPlayer)
                    photographer?.Tick();
            };
            helper.Events.Input.ButtonsChanged += (_, _) =>
            {
                if (config.OpenDashboardKey.JustPressed() && !IsTyping())
                    OpenDashboard();
            };

            helper.ConsoleCommands.Add("valleylog_sync", "Sends the current farm state to Valley Log now.", (_, _) =>
            {
                synchronizer?.Resume();
                if (!Sync(force: true))
                    Monitor.Log("Nothing sent: load a save first (as host), or check the messages above.", LogLevel.Info);
            });
            helper.ConsoleCommands.Add("valleylog_bind", "Links the loaded save to your Valley Log farm, replacing the "
                + "save it was linked to, and syncs it.", (_, _) => BindCurrentSave());
            helper.ConsoleCommands.Add("valleylog_status", "Shows the Valley Log connection status.", (_, _) => LogStatus());
        }

        private Synchronizer? CreateSynchronizer()
        {
            if (!config.Enabled)
            {
                Monitor.Log("Valley Log is disabled in config.json.", LogLevel.Info);
                return null;
            }
            if (string.IsNullOrWhiteSpace(config.ServerUrl) || string.IsNullOrWhiteSpace(config.IngestToken))
            {
                Monitor.Log("ServerUrl or IngestToken is missing in config.json. Download the mod from the Valley Log website "
                    + "after registering your farm; it comes preconfigured.", LogLevel.Warn);
                return null;
            }

            try
            {
                client = new SyncClient(config.ServerUrl, config.IngestToken.Trim());
                var sync = new Synchronizer(client);
                sync.Completed += results.Enqueue; // 게임 스레드에서 처리한다
                LogIdentity(LogLevel.Info);
                return sync;
            }
            catch (ArgumentException e)
            {
                Monitor.Log(e.Message, LogLevel.Error);
                return null;
            }
        }

        private void OnOneSecondUpdateTicked(object? sender, OneSecondUpdateTickedEventArgs e)
        {
            while (results.TryDequeue(out SyncResult? result))
                Report(result);
            AskToOpenDashboard();
            if (CanSendPhoto())
                photographer?.CheckEverySecond();

            if (--secondsUntilCheck <= 0)
            {
                secondsUntilCheck = Math.Max(1, config.SyncIntervalSeconds);
                Sync(force: false);
            }
        }

        /// <summary>게임 스레드에서 스냅샷을 만들어 synchronizer에 넘긴다.</summary>
        private bool Sync(bool force)
        {
            if (synchronizer == null || !Context.IsWorldReady)
                return false;
            if (!Context.IsMainPlayer)
            {
                if (!warnedFarmhand)
                {
                    Monitor.Log("You are a farmhand: only the host's Valley Log mod sends data.", LogLevel.Info);
                    warnedFarmhand = true;
                }
                return false;
            }
            if (!IsBoundSave())
                return false;

            try
            {
                return synchronizer.TrySync(SnapshotBuilder.Build(config.ShareModList ? Helper.ModRegistry : null, config.InstallId, ReportPartError),
                    force, DateTime.UtcNow) != null;
            }
            catch (Exception e)
            {
                Monitor.Log($"Could not read the farm state: {e}", LogLevel.Error);
                ReportError(e);
                return false;
            }
        }

        /// <summary>스냅샷의 일부를 읽지 못했다. 그 부분만 빼고 보낸다.</summary>
        private void ReportPartError(Exception e)
        {
            // 동기화할 때마다 되풀이되니 콘솔에는 한 번만 크게 남긴다.
            Monitor.LogOnce($"Could not read part of the farm state: {e}", LogLevel.Warn);
            ReportError(e);
        }

        /// <summary>이 세이브가 농장에 연결되어 잘 동기화되고 있을 때만 사진을 찍는다.</summary>
        private bool CanSendPhoto()
        {
            return Context.IsWorldReady && Context.IsMainPlayer && config.SaveId.Trim() == CurrentSaveId()
                && synchronizer is { Paused: false, LastResult.Success: true };
        }

        /// <summary>백그라운드에서 사진을 보낸다. 덤이라서 실패해도 알리지 않고, 다음 날 사진을 기다린다.</summary>
        private void SendPhoto(byte[] jpeg, GameDate date)
        {
            string result = client!.SendPhotoAsync(jpeg, date).GetAwaiter().GetResult();
            Monitor.Log($"Farm photo ({jpeg.Length / 1024} KB): {result}", LogLevel.Trace);
        }

        /// <summary>
        /// 이 모드의 오류를 백그라운드에서 운영자에게 보낸다. 같은 오류는 게임을 켠 동안 한 번만 보내고, 무슨 일이 있어도
        /// 게임과 동기화에 영향을 주지 않는다. 아무 스레드에서나 부를 수 있다.
        /// </summary>
        private void ReportError(Exception error)
        {
            try
            {
                if (!config.ReportErrors || client == null)
                    return;
                ErrorReport report = ErrorReport.Create(error, ModManifest.Version.ToString(), Constants.ApiVersion.ToString(), Game1.version,
                    RuntimeInformation.OSDescription, Environment.GetFolderPath(Environment.SpecialFolder.UserProfile));
                if (!errorFilter.ShouldSend(report))
                    return;
                SyncClient sender = client;
                Task.Run(async () => Monitor.Log($"Error report ({report.Type}): {await sender.SendErrorAsync(report).ConfigureAwait(false)}", LogLevel.Trace));
            }
            catch (Exception e)
            {
                Monitor.Log($"Could not report the error: {e.Message}", LogLevel.Trace);
            }
        }

        private static string CurrentSaveId()
        {
            return Game1.uniqueIDForThisGame.ToString(CultureInfo.InvariantCulture);
        }

        /// <summary>처음 동기화하는 세이브를 농장에 연결한다. 그 뒤로는 그 세이브만 보낸다.</summary>
        private bool IsBoundSave()
        {
            string current = CurrentSaveId();
            if (string.IsNullOrWhiteSpace(config.SaveId))
            {
                config.SaveId = current;
                Helper.WriteConfig(config);
                Monitor.Log($"Linked this save ({Game1.player.farmName.Value} Farm, id {current}) to your Valley Log farm.", LogLevel.Info);
                return true;
            }
            if (config.SaveId.Trim() == current)
                return true;

            if (!warnedOtherSave)
            {
                warnedOtherSave = true;
                Monitor.Log($"This save (id {current}) is not the one linked to your Valley Log farm (id {config.SaveId}), "
                    + "so it is not synced. To sync this save to the farm instead, run valleylog_bind.", LogLevel.Warn);
                Game1.addHUDMessage(new HUDMessage(Helper.Translation.Get("hud.other-save").ToString(), HUDMessage.error_type));
            }
            return false;
        }

        private void BindCurrentSave()
        {
            if (!Context.IsWorldReady || !Context.IsMainPlayer)
            {
                Monitor.Log("Load the save you want to link first (as host).", LogLevel.Info);
                return;
            }
            config.SaveId = CurrentSaveId();
            Helper.WriteConfig(config);
            warnedOtherSave = false;
            Monitor.Log($"Linked this save ({Game1.player.farmName.Value} Farm, id {config.SaveId}) to your Valley Log farm.", LogLevel.Info);
            synchronizer?.Resume();
            Sync(force: true);
        }

        private void Report(SyncResult result)
        {
            if (result.Success)
            {
                Monitor.Log(result.Message, LogLevel.Trace);
                readyToAsk = Context.IsWorldReady;
                if (!announcedConnection)
                {
                    announcedConnection = true;
                    Game1.addHUDMessage(new HUDMessage(ConnectedMessage(), HUDMessage.newQuest_type));
                }
                return;
            }

            switch (result.Failure)
            {
                case SyncFailure.Unauthorized:
                    Monitor.Log(result.Message, LogLevel.Error);
                    Game1.addHUDMessage(new HUDMessage(Helper.Translation.Get("hud.unauthorized").ToString(), HUDMessage.error_type));
                    break;
                case SyncFailure.Rejected:
                    Monitor.Log(result.Message, LogLevel.Warn);
                    break;
                default:
                    Monitor.Log($"{result.Message} Will retry.", LogLevel.Debug);
                    break;
            }
        }

        private string ConnectedMessage()
        {
            return config.OpenDashboardKey.IsBound && DashboardUrl.Build(config.ServerUrl, config.FarmId) != null
                ? Helper.Translation.Get("hud.connected-key", new { key = config.OpenDashboardKey.ToString() }).ToString()
                : Helper.Translation.Get("hud.connected").ToString();
        }

        /// <summary>처음 연결됐을 때 한 번만 묻는다. 이벤트, 메뉴, 낚시 등이 끝나서 움직일 수 있을 때까지 기다린다.</summary>
        private void AskToOpenDashboard()
        {
            if (!readyToAsk || config.AskedToOpenDashboard || !Context.CanPlayerMove
                || DashboardUrl.Build(config.ServerUrl, config.FarmId) == null)
                return;
            RememberAsked();
            GameLocation location = Game1.currentLocation;
            location.createQuestionDialogue(Helper.Translation.Get("ask.open-dashboard").ToString(), location.createYesNoResponses(),
                (_, answer) =>
                {
                    if (answer == "Yes")
                        OpenDashboard();
                });
        }

        private void RememberAsked()
        {
            if (config.AskedToOpenDashboard)
                return;
            config.AskedToOpenDashboard = true;
            Helper.WriteConfig(config);
        }

        /// <summary>채팅이나 이름 칸처럼 글자를 입력하는 중.</summary>
        private static bool IsTyping()
        {
            return Game1.keyboardDispatcher?.Subscriber?.Selected == true || Game1.chatBox?.isActive() == true;
        }

        /// <summary>
        /// 기본 브라우저로 대시보드를 연다. 가능하면 그 브라우저를 주인으로 확인하는 코드를 붙인다.
        /// 서버와 브라우저를 기다리는 동안 게임이 멈추지 않도록 백그라운드에서 한다.
        /// </summary>
        private void OpenDashboard()
        {
            string? plainUrl = DashboardUrl.Build(config.ServerUrl, config.FarmId);
            if (plainUrl == null)
            {
                Monitor.Log("No dashboard to open: ServerUrl or FarmId is missing in config.json. Download the mod from the Valley Log website.", LogLevel.Warn);
                if (Context.IsWorldReady)
                    Game1.addHUDMessage(new HUDMessage(Helper.Translation.Get("hud.no-farm").ToString(), HUDMessage.error_type));
                return;
            }
            if (openingDashboard)
                return;
            openingDashboard = true;
            RememberAsked(); // 스스로 열었으면 물어볼 필요가 없다
            Task.Run(async () =>
            {
                try
                {
                    string? code = client == null ? null : await client.GetOwnerCodeAsync().ConfigureAwait(false);
                    string url = DashboardUrl.Build(config.ServerUrl, config.FarmId, code) ?? plainUrl;
                    Process.Start(new ProcessStartInfo(url) { UseShellExecute = true })?.Dispose();
                }
                catch (Exception e)
                {
                    // 코드는 비밀이라 로그에는 코드 없는 주소만 남긴다.
                    Monitor.Log($"Could not open the browser ({e.GetType().Name}). Open this address yourself: {plainUrl}", LogLevel.Warn);
                }
                finally
                {
                    openingDashboard = false;
                }
            });
        }

        /// <summary>플레이어가 농장을 찾을 수 있도록 설치 ID와 대시보드 링크를 출력한다.</summary>
        private void LogIdentity(LogLevel level)
        {
            string installId = string.IsNullOrWhiteSpace(config.InstallId) ? "(none)" : config.InstallId;
            Monitor.Log($"Valley Log install ID: {installId}", level);
            Monitor.Log(string.IsNullOrWhiteSpace(config.FarmId)
                ? $"Valley Log server: {config.ServerUrl}"
                : $"Valley Log dashboard: {config.ServerUrl.TrimEnd('/')}/farms/{config.FarmId}", level);
        }

        private void LogStatus()
        {
            LogIdentity(LogLevel.Info);
            if (synchronizer == null)
            {
                Monitor.Log("Not syncing (see earlier messages about config.json).", LogLevel.Info);
                return;
            }
            string last = synchronizer.LastSuccessUtc is DateTime t ? $"{(DateTime.UtcNow - t).TotalSeconds:0}s ago" : "never";
            Monitor.Log($"Server: {config.ServerUrl}. Last successful sync: {last}. Paused: {synchronizer.Paused}. "
                + $"Last result: {synchronizer.LastResult?.Message ?? "-"}", LogLevel.Info);
            string bound = string.IsNullOrWhiteSpace(config.SaveId) ? "none yet (the first save that syncs)" : config.SaveId;
            string loaded = Context.IsWorldReady ? CurrentSaveId() : "-";
            Monitor.Log($"Linked save: {bound}. Loaded save: {loaded}.", LogLevel.Info);
        }
    }
}
