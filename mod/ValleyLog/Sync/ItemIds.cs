namespace ValleyLog.Sync
{
    public static class ItemIds
    {
        private const string ObjectPrefix = "(O)";

        /// <summary>아이템 종류 접두사를 뗀다: "(O)128" → "128". 서버의 카탈로그는 접두사 없는 id를 쓴다.</summary>
        public static string Unqualify(string itemId)
        {
            return itemId.StartsWith(ObjectPrefix, System.StringComparison.Ordinal)
                ? itemId.Substring(ObjectPrefix.Length)
                : itemId;
        }
    }
}
