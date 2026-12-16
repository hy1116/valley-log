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
            // 딕셔너리 키는 아이템 id와 주민 이름이니 그대로 둔다.
            DictionaryKeyPolicy = null,
        };

        public static string Serialize(FarmSnapshot snapshot)
        {
            return JsonSerializer.Serialize(snapshot, Options);
        }

        /// <summary>
        /// 언제 읽었는지와 관계없이 게임 상태를 식별해서, 바뀌지 않은 상태는 다시 보내지 않게 한다.
        /// 같은 상태의 지문이 같아지도록, 부르는 쪽에서 정렬된 컬렉션으로 스냅샷을 만든다.
        /// </summary>
        public static string Fingerprint(FarmSnapshot snapshot)
        {
            string json = Serialize(snapshot with { CapturedAt = null });
            byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(json));
            return Convert.ToHexString(hash);
        }
    }
}
