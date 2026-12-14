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
        /// <summary>Sends a serialized snapshot. Throws <see cref="SyncException"/> on failure.</summary>
        Task<bool> SendAsync(string snapshotJson);
    }

    public enum SyncFailure
    {
        /// <summary>Network problem or server error; worth retrying later.</summary>
        Transient,
        /// <summary>The token was rejected; retrying will not help until the config changes.</summary>
        Unauthorized,
        /// <summary>The server rejected the data itself.</summary>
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

    /// <summary>HTTP client for PUT /api/ingest/snapshot.</summary>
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
                    return true; // accepted; the body is informational only
                }
            }
        }
    }
}
