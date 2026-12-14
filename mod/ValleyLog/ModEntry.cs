using System;
using System.Collections.Concurrent;
using System.Globalization;
using StardewModdingAPI;
using StardewModdingAPI.Events;
using StardewValley;
using ValleyLog.Sync;

namespace ValleyLog
{
    /// <summary>
    /// Sends the farm state to Valley Log when a save loads, each day starts, after saving, and every few
    /// seconds while playing if anything changed. Only the host sends: it has every farmer's data, and only
    /// from the save the farm is bound to (<see cref="ModConfig.SaveId"/>), so other saves never overwrite it.
    /// </summary>
    internal sealed class ModEntry : Mod
    {
        private ModConfig config = new();
        private Synchronizer? synchronizer;
        private readonly ConcurrentQueue<SyncResult> results = new();
        private int secondsUntilCheck;
        private bool announcedConnection;
        private bool warnedFarmhand;
        private bool warnedOtherSave;

        public override void Entry(IModHelper helper)
        {
            config = helper.ReadConfig<ModConfig>();
            synchronizer = CreateSynchronizer();

            helper.Events.GameLoop.SaveLoaded += (_, _) => Sync(force: true);
            helper.Events.GameLoop.DayStarted += (_, _) => Sync(force: true);
            helper.Events.GameLoop.Saved += (_, _) => Sync(force: true);
            helper.Events.GameLoop.ReturnedToTitle += (_, _) =>
            {
                warnedFarmhand = false;
                warnedOtherSave = false;
            };
            helper.Events.GameLoop.OneSecondUpdateTicked += OnOneSecondUpdateTicked;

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
                var sync = new Synchronizer(new SyncClient(config.ServerUrl, config.IngestToken.Trim()));
                sync.Completed += results.Enqueue; // handled on the game thread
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

            if (--secondsUntilCheck <= 0)
            {
                secondsUntilCheck = Math.Max(1, config.SyncIntervalSeconds);
                Sync(force: false);
            }
        }

        /// <summary>Builds a snapshot on the game thread and hands it to the synchronizer.</summary>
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
                return synchronizer.TrySync(SnapshotBuilder.Build(config.ShareModList ? Helper.ModRegistry : null, config.InstallId), force, DateTime.UtcNow) != null;
            }
            catch (Exception e)
            {
                Monitor.Log($"Could not read the farm state: {e}", LogLevel.Error);
                return false;
            }
        }

        private static string CurrentSaveId()
        {
            return Game1.uniqueIDForThisGame.ToString(CultureInfo.InvariantCulture);
        }

        /// <summary>Binds the first save that syncs to the farm; afterwards only that save is sent.</summary>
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
                if (!announcedConnection)
                {
                    announcedConnection = true;
                    Game1.addHUDMessage(new HUDMessage(Helper.Translation.Get("hud.connected").ToString(), HUDMessage.newQuest_type));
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

        /// <summary>Prints the install id and dashboard link so players can find their farm.</summary>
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
