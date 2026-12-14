using System;
using System.Threading;
using System.Threading.Tasks;

namespace ValleyLog.Sync
{
    public sealed record SyncResult(bool Success, bool Applied, SyncFailure? Failure, string Message);

    /// <summary>
    /// Decides when to send: at most one request in flight, unchanged state is skipped, failures back off,
    /// and a rejected token pauses syncing until <see cref="Resume"/>. Game-independent so it can be tested.
    /// </summary>
    public sealed class Synchronizer
    {
        private static readonly TimeSpan MaxBackoff = TimeSpan.FromMinutes(5);
        private static readonly TimeSpan BaseBackoff = TimeSpan.FromSeconds(5);

        private readonly ISnapshotSender sender;
        private readonly object gate = new();
        private bool inFlight;
        private string? lastSentFingerprint;
        private DateTime retryAfterUtc = DateTime.MinValue;
        private int consecutiveFailures;

        public Synchronizer(ISnapshotSender sender)
        {
            this.sender = sender;
        }

        /// <summary>Raised on a background thread when a send finishes.</summary>
        public event Action<SyncResult>? Completed;

        public bool Paused { get; private set; }

        public DateTime? LastSuccessUtc { get; private set; }

        public SyncResult? LastResult { get; private set; }

        /// <summary>Clears pause and backoff, e.g. after the player asks to sync manually.</summary>
        public void Resume()
        {
            lock (gate)
            {
                Paused = false;
                retryAfterUtc = DateTime.MinValue;
            }
        }

        /// <summary>
        /// Sends the snapshot if appropriate. <paramref name="force"/> re-sends even unchanged state.
        /// Returns the running send, or null if nothing was sent.
        /// </summary>
        public Task? TrySync(FarmSnapshot snapshot, bool force, DateTime nowUtc)
        {
            string fingerprint = SnapshotJson.Fingerprint(snapshot);
            lock (gate)
            {
                if (inFlight || Paused) return null;
                if (!force && nowUtc < retryAfterUtc) return null;
                if (!force && fingerprint == lastSentFingerprint) return null;
                inFlight = true;
            }

            string json = SnapshotJson.Serialize(snapshot);
            return Task.Run(() => SendAsync(json, fingerprint));
        }

        private async Task SendAsync(string json, string fingerprint)
        {
            SyncResult result;
            try
            {
                bool applied = await sender.SendAsync(json).ConfigureAwait(false);
                lock (gate)
                {
                    lastSentFingerprint = fingerprint;
                    consecutiveFailures = 0;
                    retryAfterUtc = DateTime.MinValue;
                    LastSuccessUtc = DateTime.UtcNow;
                }
                result = new SyncResult(true, applied, null, applied ? "Synced." : "Server already had newer data.");
            }
            catch (Exception caught)
            {
                SyncException e = caught as SyncException
                    ?? new SyncException(SyncFailure.Transient, $"Unexpected error: {caught.Message}", caught);
                lock (gate)
                {
                    consecutiveFailures++;
                    if (e.Failure == SyncFailure.Unauthorized)
                    {
                        Paused = true;
                    }
                    else
                    {
                        double seconds = Math.Min(MaxBackoff.TotalSeconds, BaseBackoff.TotalSeconds * Math.Pow(2, consecutiveFailures - 1));
                        retryAfterUtc = DateTime.UtcNow.AddSeconds(seconds);
                    }
                }
                result = new SyncResult(false, false, e.Failure, e.Message);
            }
            finally
            {
                lock (gate) inFlight = false;
            }

            LastResult = result;
            Completed?.Invoke(result);
        }
    }
}
