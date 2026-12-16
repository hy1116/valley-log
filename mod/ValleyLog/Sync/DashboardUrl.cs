using System;

namespace ValleyLog.Sync
{
    /// <summary>농장 대시보드의 주소. 게임과 무관해서 테스트할 수 있다.</summary>
    public static class DashboardUrl
    {
        /// <param name="ownerCode">브라우저를 주인으로 확인하는 1회용 코드. 서버 기록에 남지 않게 # 뒤에 붙인다.</param>
        /// <returns>설정이 비어 있거나 잘못되어 열 수 없으면 null.</returns>
        public static string? Build(string? serverUrl, string? farmId, string? ownerCode = null)
        {
            // 주소를 운영체제에 넘겨 열기 때문에 웹 주소와 농장 id가 아닌 것은 받지 않는다.
            if (!Guid.TryParse(farmId?.Trim(), out Guid id)
                || !Uri.TryCreate(serverUrl?.Trim().TrimEnd('/') + "/", UriKind.Absolute, out Uri? server)
                || (server.Scheme != Uri.UriSchemeHttps && server.Scheme != Uri.UriSchemeHttp))
            {
                return null;
            }
            string url = new Uri(server, $"farms/{id}").AbsoluteUri;
            return string.IsNullOrEmpty(ownerCode) ? url : $"{url}#owner={Uri.EscapeDataString(ownerCode)}";
        }
    }
}
