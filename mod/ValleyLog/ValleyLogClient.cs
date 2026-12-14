using System;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading.Tasks;
using Newtonsoft.Json;
using Newtonsoft.Json.Serialization;

namespace ValleyLog
{
    /// <summary>HTTP client for the Valley Log server API.</summary>
    internal sealed class ValleyLogClient
    {
        public static readonly JsonSerializerSettings Json = new()
        {
            ContractResolver = new DefaultContractResolver
            {
                // camelCase property names, but keep dictionary keys (NPC names, item ids) as they are
                NamingStrategy = new CamelCaseNamingStrategy { ProcessDictionaryKeys = false },
            },
            NullValueHandling = NullValueHandling.Ignore,
        };

        private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

        public sealed class CreatedFarm
        {
            public string FarmId { get; set; } = "";
            public string IngestToken { get; set; } = "";
        }

        public sealed class IngestResult
        {
            public string FarmId { get; set; } = "";
            public bool Applied { get; set; }
        }

        /// <summary>POST /api/farms — registers a farm and returns its ingest token.</summary>
        public async Task<CreatedFarm> RegisterAsync(string serverUrl, string? name)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, Url(serverUrl, "/api/farms"))
            {
                Content = JsonBody(new { name }),
            };
            string body = await Send(request);
            return JsonConvert.DeserializeObject<CreatedFarm>(body, Json)
                   ?? throw new ValleyLogException("Empty response from server");
        }

        /// <summary>PUT /api/ingest/snapshot — uploads the current farm state.</summary>
        public async Task<IngestResult> PutSnapshotAsync(string serverUrl, string token, string snapshotJson)
        {
            using var request = new HttpRequestMessage(HttpMethod.Put, Url(serverUrl, "/api/ingest/snapshot"))
            {
                Content = new StringContent(snapshotJson, Encoding.UTF8, "application/json"),
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            string body = await Send(request);
            return JsonConvert.DeserializeObject<IngestResult>(body, Json)
                   ?? throw new ValleyLogException("Empty response from server");
        }

        private static async Task<string> Send(HttpRequestMessage request)
        {
            HttpResponseMessage response;
            try
            {
                response = await Http.SendAsync(request).ConfigureAwait(false);
            }
            catch (HttpRequestException e)
            {
                throw new ValleyLogException($"Cannot reach {request.RequestUri}: {e.Message}");
            }
            catch (TaskCanceledException)
            {
                throw new ValleyLogException($"Timed out calling {request.RequestUri}");
            }

            using (response)
            {
                string body = await response.Content.ReadAsStringAsync().ConfigureAwait(false);
                if (response.StatusCode == HttpStatusCode.Unauthorized)
                    throw new ValleyLogException("Ingest token was rejected (401). Run 'valleylog_register' or fix IngestToken in config.json.", unauthorized: true);
                if (!response.IsSuccessStatusCode)
                    throw new ValleyLogException($"Server returned {(int)response.StatusCode}: {body}");
                return body;
            }
        }

        private static StringContent JsonBody(object value)
        {
            return new StringContent(JsonConvert.SerializeObject(value, Json), Encoding.UTF8, "application/json");
        }

        private static Uri Url(string serverUrl, string path)
        {
            return new Uri(serverUrl.TrimEnd('/') + path);
        }
    }

    internal sealed class ValleyLogException : Exception
    {
        public bool Unauthorized { get; }

        public ValleyLogException(string message, bool unauthorized = false) : base(message)
        {
            Unauthorized = unauthorized;
        }
    }
}
