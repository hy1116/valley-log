using System;
using System.Collections.Generic;
using System.Linq;

namespace ValleyLog.Sync
{
    /// <summary>보관함을 늘 같은 순서로 보낸다. 순서가 흔들리면 지문이 바뀌어 같은 상태를 다시 보낸다.</summary>
    public static class StorageOrder
    {
        private static readonly string[] Kinds = { "inventory", "fridge", "junimo", "chest" };

        /// <summary>소지품은 받은 순서(농부 순서) 그대로 맨 앞에, 나머지는 종류, 장소, 위아래, 왼쪽부터.</summary>
        public static IReadOnlyList<ItemStorage> Sort(IEnumerable<ItemStorage> storages)
        {
            return storages
                .Select((s, i) => (s, i))
                .OrderBy(p => Rank(p.s.Kind))
                .ThenBy(p => p.s.Kind == "inventory" ? p.i : 0)
                .ThenBy(p => p.s.Place ?? "", StringComparer.Ordinal)
                .ThenBy(p => p.s.Y ?? -1)
                .ThenBy(p => p.s.X ?? -1)
                .ThenBy(p => p.i)
                .Select(p => p.s)
                .ToList();
        }

        private static int Rank(string kind)
        {
            int index = Array.IndexOf(Kinds, kind);
            return index < 0 ? Kinds.Length : index;
        }
    }
}
