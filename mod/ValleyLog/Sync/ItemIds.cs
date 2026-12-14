namespace ValleyLog.Sync
{
    public static class ItemIds
    {
        private const string ObjectPrefix = "(O)";

        /// <summary>Strips the object type qualifier: "(O)128" → "128". The server's catalog uses unqualified ids.</summary>
        public static string Unqualify(string itemId)
        {
            return itemId.StartsWith(ObjectPrefix, System.StringComparison.Ordinal)
                ? itemId.Substring(ObjectPrefix.Length)
                : itemId;
        }
    }
}
