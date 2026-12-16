using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Threading;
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
        private static readonly TimeSpan OwnerCodeTimeout = TimeSpan.FromSeconds(4);

        private readonly HttpClient http;
        private readonly Uri endpoint;
        private readonly Uri ownerCodeEndpoint;
        private readonly Uri photoEndpoint;
        private readonly Uri errorEndpoint;
        private readonly string token;

        public SyncClient(string serverUrl, string token, HttpMessageHandler? handler = null)
        {
            if (!Uri.TryCreate(serverUrl.TrimEnd('/') + "/", UriKind.Absolute, out Uri? baseUri)
                || (baseUri.Scheme != Uri.UriSchemeHttps && baseUri.Scheme != Uri.UriSchemeHttp))
            {
                throw new ArgumentException($"ServerUrl '{serverUrl}' is not a valid http(s) URL.", nameof(serverUrl));
            }
            this.endpoint = new Uri(baseUri, "api/ingest/snapshot");
            this.ownerCodeEndpoint = new Uri(baseUri, "api/ingest/owner-code");
            this.photoEndpoint = new Uri(baseUri, "api/ingest/photo");
            this.errorEndpoint = new Uri(baseUri, "api/ingest/errors");
            this.token = token;
            this.http = handler == null ? new HttpClient() : new HttpClient(handler);
            this.http.Timeout = TimeSpan.FromSeconds(15);
        }

        /// <summary>
        /// 대시보드를 여는 브라우저를 농장 주인으로 확인하는 1회용 코드를 받는다. 없어도 대시보드는 열 수 있으므로
        /// 실패하면 예외 대신 null을 돌려주고, 플레이어가 기다리지 않게 일찍 포기한다.
        /// </summary>
        public async Task<string?> GetOwnerCodeAsync()
        {
            try
            {
                using var timeout = new CancellationTokenSource(OwnerCodeTimeout);
                using var request = new HttpRequestMessage(HttpMethod.Post, ownerCodeEndpoint);
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                using HttpResponseMessage response = await http.SendAsync(request, timeout.Token).ConfigureAwait(false);
                if (!response.IsSuccessStatusCode)
                    return null;
                using JsonDocument doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync().ConfigureAwait(false));
                return doc.RootElement.GetProperty("code").GetString();
            }
            catch (Exception)
            {
                return null;
            }
        }

        /// <summary>농장 사진을 보낸다. 없어도 되는 것이라 실패해도 예외를 던지지 않는다.</summary>
        /// <param name="date">찍었을 때의 농장 속 날짜.</param>
        /// <returns>로그에 남길 결과.</returns>
        public async Task<string> SendPhotoAsync(byte[] jpeg, GameDate date)
        {
            try
            {
                var uri = new Uri(photoEndpoint, $"?year={date.Year}&season={Uri.EscapeDataString(date.Season)}&day={date.Day}");
                using var request = new HttpRequestMessage(HttpMethod.Put, uri) { Content = new ByteArrayContent(jpeg) };
                request.Content.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                using HttpResponseMessage response = await http.SendAsync(request).ConfigureAwait(false);
                if (response.IsSuccessStatusCode)
                    return "sent.";
                return response.StatusCode == HttpStatusCode.Conflict
                    ? "not kept, the owner turned photos off on the dashboard."
                    : $"not sent, server error {(int)response.StatusCode}.";
            }
            catch (Exception e)
            {
                return $"not sent, {e.Message}";
            }
        }

        /// <summary>모드의 오류를 보낸다. 실패해도 예외를 던지지 않고, 다시 보내지도 않는다.</summary>
        /// <returns>로그에 남길 결과.</returns>
        public async Task<string> SendErrorAsync(ErrorReport report)
        {
            try
            {
                using var request = new HttpRequestMessage(HttpMethod.Post, errorEndpoint)
                {
                    Content = new StringContent(report.ToJson(), Encoding.UTF8, "application/json"),
                };
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                using HttpResponseMessage response = await http.SendAsync(request).ConfigureAwait(false);
                return response.IsSuccessStatusCode ? "sent." : $"not sent, server error {(int)response.StatusCode}.";
            }
            catch (Exception e)
            {
                return $"not sent, {e.Message}";
            }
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
