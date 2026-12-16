using StardewModdingAPI.Utilities;

namespace ValleyLog
{
    /// <summary>config.json에 저장되는 모드 설정. 내려받은 모드에는 웹사이트가 값을 채워 둔다.</summary>
    public sealed class ModConfig
    {
        /// <summary>false로 바꾸면 데이터를 보내지 않는다.</summary>
        public bool Enabled { get; set; } = true;

        /// <summary>Valley Log 서버의 기본 URL. 예: https://valleylog.hypepia.com.</summary>
        public string ServerUrl { get; set; } = "";

        /// <summary>농장의 수집 토큰(vl_...). 농장에 쓸 수 있는 값이니 비밀로 한다.</summary>
        public string IngestToken { get; set; } = "";

        /// <summary>웹사이트의 농장 id(내려받을 때 채워진다). 대시보드 링크를 보여 줄 때 쓴다.</summary>
        public string FarmId { get; set; } = "";

        /// <summary>이 다운로드의 무작위 id. SMAPI 콘솔과 대시보드에 보인다.</summary>
        public string InstallId { get; set; } = "";

        /// <summary>
        /// 이 농장에 연결된 세이브(게임의 고유 id). 처음 동기화한 세이브로 자동 설정되어, 다른 세이브를 열어도
        /// 이 농장을 덮어쓰지 않는다. 세이브를 바꾸려면 값을 비우거나 valleylog_bind를 실행한다.
        /// </summary>
        public string SaveId { get; set; } = "";

        /// <summary>설치된 모드 목록을 함께 보낼지(농장 대시보드에 보인다).</summary>
        public bool ShareModList { get; set; } = true;

        /// <summary>게임 속 하루에 한 번 농장 사진을 찍어 보낼지(농장 링크를 아는 사람이면 볼 수 있다).</summary>
        public bool SendFarmPhoto { get; set; } = true;

        /// <summary>이 모드에서 오류가 나면 Valley Log 운영자에게 보낼지.</summary>
        public bool ReportErrors { get; set; } = true;

        /// <summary>플레이 중 변경을 확인하는 간격(초). 바뀌지 않은 상태는 다시 보내지 않는다.</summary>
        public int SyncIntervalSeconds { get; set; } = 5;

        /// <summary>농장 대시보드를 브라우저로 여는 키. "None"으로 바꾸면 끈다.</summary>
        public KeybindList OpenDashboardKey { get; set; } = KeybindList.Parse("F8");

        /// <summary>대시보드를 열지 이미 물어봤는지. 처음 연결됐을 때 한 번만 묻는다.</summary>
        public bool AskedToOpenDashboard { get; set; }
    }
}
