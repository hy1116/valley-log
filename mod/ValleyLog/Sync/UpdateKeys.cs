using System;
using System.Collections.Generic;
using System.Globalization;

namespace ValleyLog.Sync
{
    /// <summary>SMAPI가 새 버전을 찾는 곳을 적은, 모드 manifest의 업데이트 키를 읽는다.</summary>
    public static class UpdateKeys
    {
        /// <summary>
        /// "Nexus:1915"나 "Nexus:1915@subkey" 같은 키에 있는 Nexus Mods 페이지 번호. 없으면 null.
        /// 아직 페이지가 없는 제작자는 "Nexus:-1"이나 "Nexus:???" 같은 임시 값을 남겨 두곤 한다.
        /// </summary>
        public static int? NexusId(IEnumerable<string>? updateKeys)
        {
            foreach (string? key in updateKeys ?? Array.Empty<string>())
            {
                string[] parts = (key ?? "").Split(':', 2);
                if (parts.Length == 2
                    && parts[0].Trim().Equals("Nexus", StringComparison.OrdinalIgnoreCase)
                    && int.TryParse(parts[1].Split('@')[0].Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out int id)
                    && id > 0)
                {
                    return id;
                }
            }
            return null;
        }
    }
}
