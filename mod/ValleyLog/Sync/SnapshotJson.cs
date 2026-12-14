using System;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace ValleyLog.Sync
{
    public static class SnapshotJson
    {
        private static readonly JsonSerializerOptions Options = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            // Dictionary keys are item ids and villager names: keep them exactly as they are.
            DictionaryKeyPolicy = null,
        };

        public static string Serialize(FarmSnapshot snapshot)
        {
            return JsonSerializer.Serialize(snapshot, Options);
        }

        /// <summary>
        /// Identifies the game state regardless of when it was captured, so unchanged state is not re-sent.
        /// Callers should build snapshots with sorted collections so equal state gives equal fingerprints.
        /// </summary>
        public static string Fingerprint(FarmSnapshot snapshot)
        {
            string json = Serialize(snapshot with { CapturedAt = null });
            byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(json));
            return Convert.ToHexString(hash);
        }
    }
}
