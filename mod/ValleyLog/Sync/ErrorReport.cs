using System;
using System.Collections.Generic;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ValleyLog.Sync
{
    /// <summary>
    /// POST /api/ingest/errors의 전송 형식(서버의 ModErrorController.ModError). 서버가 길거나 낯선 글자가 든 값을
    /// 거절하므로 만들 때 맞춘다. PC 사용자의 이름이 든 폴더와 농장 열쇠는 뺀다.
    /// </summary>
    /// <param name="Type">예외 클래스.</param>
    /// <param name="Stack">메시지를 뺀 스택. 서버는 종류와 스택이 같으면 같은 오류로 본다.</param>
    public sealed record ErrorReport(string Type, string? Message, string? Stack, string ModVersion, string? SmapiVersion, string? GameVersion, string? Os)
    {
        public const int MaxTypeLength = 200;
        public const int MaxMessageLength = 1000;
        public const int MaxStackLength = 8000;
        public const int MaxVersionLength = 32;
        public const int MaxOsLength = 100;
        private const int MaxInnerErrors = 5;

        /// <summary>PC 사용자의 이름을 딴 폴더. 이름에 띄어쓰기가 있을 수 있다.</summary>
        private static readonly Regex UserFolder = new(@"([\\/](?:users|home)[\\/]+)[^\\/\r\n]+", RegexOptions.IgnoreCase);
        private static readonly Regex FarmKey = new("vl_[A-Za-z0-9_-]+");
        private static readonly JsonSerializerOptions Json = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

        /// <param name="home">PC 사용자의 폴더. 흔한 자리가 아니어도 빼기 위해서다.</param>
        public static ErrorReport Create(Exception error, string modVersion, string? smapiVersion, string? gameVersion, string? os, string? home = null)
        {
            string type = Regex.Replace(error.GetType().ToString(), @"[^A-Za-z0-9_.+`<>\[\], ]", "_");
            string version = Regex.Replace(modVersion, "[^A-Za-z0-9_.+-]", "_");
            return new ErrorReport(
                Truncate(type, MaxTypeLength)!,
                Truncate(Clean(error.Message, home), MaxMessageLength),
                Truncate(Clean(StackOf(error), home), MaxStackLength),
                Truncate(version, MaxVersionLength)!,
                Truncate(smapiVersion, MaxVersionLength),
                Truncate(gameVersion, MaxVersionLength),
                Truncate(os, MaxOsLength));
        }

        public string ToJson() => JsonSerializer.Serialize(this, Json);

        /// <summary>메시지에는 매번 다른 값이 들어갈 수 있으므로, 안쪽 예외도 종류와 스택만 적는다.</summary>
        private static string StackOf(Exception error)
        {
            var text = new StringBuilder(error.StackTrace);
            Exception? inner = error.InnerException;
            for (int i = 0; inner != null && i < MaxInnerErrors; i++, inner = inner.InnerException)
                text.Append("\n--- ").Append(inner.GetType()).Append('\n').Append(inner.StackTrace);
            return text.ToString();
        }

        private static string? Clean(string? text, string? home)
        {
            if (text == null)
                return null;
            string cleaned = text.Replace("\0", "");
            if (home is { Length: > 3 })
                cleaned = cleaned.Replace(home, "~", StringComparison.OrdinalIgnoreCase);
            cleaned = UserFolder.Replace(cleaned, "$1…");
            return FarmKey.Replace(cleaned, "vl_…").Trim();
        }

        private static string? Truncate(string? text, int maxLength)
        {
            return text == null || text.Length <= maxLength ? text : text.Substring(0, maxLength);
        }
    }

    /// <summary>같은 오류를 게임을 켠 동안 한 번만 보내게 고른다. 여러 스레드에서 불러도 된다.</summary>
    public sealed class ErrorFilter
    {
        /// <summary>서버는 농장마다 한 시간에 20개까지 받는다.</summary>
        public const int MaxPerSession = 10;

        private readonly HashSet<(string, string?)> seen = new();

        public bool ShouldSend(ErrorReport report)
        {
            lock (seen)
                return seen.Count < MaxPerSession && seen.Add((report.Type, string.IsNullOrEmpty(report.Stack) ? report.Message : report.Stack));
        }
    }
}
