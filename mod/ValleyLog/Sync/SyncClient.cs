using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;

namespace ValleyLog.Sync
{
    public interface ISnapshotSender
    {
        /// <summary>직렬화한 스냅샷을 보낸다. 실패하면 <see cref="SyncException"/>을 던진다.</summary>
        Task<bool> SendAsync(string snapshotJson);
    }

    public enum SyncFailure
    {
        /// <summary>네트워크 문제나 서버 오류. 나중에 다시 시도할 만하다.</summary>
        Transient,
        /// <summary>토큰이 거절됐다. 설정을 바꾸기 전에는 다시 시도해도 소용없다.</summary>
        Unauthorized,
        /// <summary>서버가 데이터 자체를 거절했다.</summary>
        Rejected,
    }

    public sealed class SyncException : Exception
    {
        public SyncException(SyncFailure failure, string message, Exception? inner = null)
            : base(message, inner)
        {
            Failure = failure;
        }

        public SyncFailure Failure { get; }
    }

    /// <summary>PUT /api/ingest/snapshot을 부르는 HTTP 클라이언트.</summary>
    public sealed class SyncClient : ISnapshotSender
    {
        private readonly HttpClient http;
        private readonly Uri endpoint;
        private readonly string token;

        public SyncClient(string serverUrl, string token, HttpMessageHandler? handler = null)
        {
            if (!Uri.TryCreate(serverUrl.TrimEnd('/') + "/", UriKind.Absolute, out Uri? baseUri)
                || (baseUri.Scheme != Uri.UriSchemeHttps && baseUri.Scheme != Uri.UriSchemeHttp))
            {
                throw new ArgumentException($"ServerUrl '{serverUrl}' is not a valid http(s) URL.", nameof(serverUrl));
            }
            this.endpoint = new Uri(baseUri, "api/ingest/snapshot");
            this.token = token;
            this.http = handler == null ? new HttpClient() : new HttpClient(handler);
            this.http.Timeout = TimeSpan.FromSeconds(15);
        }

        public async Task<bool> SendAsync(string snapshotJson)
        {
            using var request = new HttpRequestMessage(HttpMethod.Put, endpoint)
            {
                Content = new StringContent(snapshotJson, Encoding.UTF8, "application/json"),
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);

            HttpResponseMessage response;
            try
            {
                response = await http.SendAsync(request).ConfigureAwait(false);
            }
            catch (Exception e) when (e is HttpRequestException || e is TaskCanceledException)
            {
                throw new SyncException(SyncFailure.Transient, $"Could not reach {endpoint.Host}: {e.Message}", e);
            }

            using (response)
            {
                string body = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
                if (response.StatusCode == HttpStatusCode.Unauthorized)
                    throw new SyncException(SyncFailure.Unauthorized, "The server rejected the ingest token. Download the mod again from the website.");
                if (response.StatusCode == HttpStatusCode.BadRequest)
                    throw new SyncException(SyncFailure.Rejected, $"The server rejected the data: {body}");
                if (!response.IsSuccessStatusCode)
                    throw new SyncException(SyncFailure.Transient, $"Server error {(int)response.StatusCode}.");

                try
                {
                    using JsonDocument doc = JsonDocument.Parse(body);
                    return doc.RootElement.TryGetProperty("applied", out JsonElement applied) && applied.GetBoolean();
                }
                catch (JsonException)
                {
                    return true; // 받아들여졌다. 본문은 참고용일 뿐이다
                }
            }
        }
    }
}
