using System;
using System.Threading;
using System.Threading.Tasks;

namespace ValleyLog.Sync
{
    public sealed record SyncResult(bool Success, bool Applied, SyncFailure? Failure, string Message);

    /// <summary>
    /// 언제 보낼지 정한다. 한 번에 요청 하나만 보내고, 바뀌지 않은 상태는 건너뛰고, 실패하면 간격을 늘리고,
    /// 토큰이 거절되면 <see cref="Resume"/>까지 동기화를 멈춘다. 게임과 무관해서 테스트할 수 있다.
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

        /// <summary>전송이 끝나면 백그라운드 스레드에서 발생한다.</summary>
        public event Action<SyncResult>? Completed;

        public bool Paused { get; private set; }

        public DateTime? LastSuccessUtc { get; private set; }

        public SyncResult? LastResult { get; private set; }

        /// <summary>멈춤과 재시도 대기를 푼다. 예: 플레이어가 직접 동기화를 요청한 뒤.</summary>
        public void Resume()
        {
            lock (gate)
            {
                Paused = false;
                retryAfterUtc = DateTime.MinValue;
            }
        }

        /// <summary>
        /// 필요하면 스냅샷을 보낸다. <paramref name="force"/>면 바뀌지 않은 상태도 다시 보낸다.
        /// 진행 중인 전송을 돌려주고, 보낸 것이 없으면 null을 돌려준다.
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
