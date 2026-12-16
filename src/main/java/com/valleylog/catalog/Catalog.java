package com.valleylog.catalog;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** 한 종류의 항목을 순서대로 담고 id로 찾는, 바뀌지 않는 컬렉션. */
public final class Catalog<T extends CatalogEntry> {

    private final List<T> entries;
    private final Map<String, T> byId;

    Catalog(String name, List<T> entries) {
        Map<String, T> index = new LinkedHashMap<>();
        for (T entry : entries) {
            if (entry.id() == null || entry.id().isBlank()) {
                throw new IllegalStateException("Catalog '%s' has an entry without id: %s".formatted(name, entry));
            }
            if (index.putIfAbsent(entry.id(), entry) != null) {
                throw new IllegalStateException("Catalog '%s' has duplicate id '%s'".formatted(name, entry.id()));
            }
        }
        this.entries = List.copyOf(entries);
        this.byId = Collections.unmodifiableMap(index);
    }

    public List<T> all() {
        return entries;
    }

    public Optional<T> find(String id) {
        return Optional.ofNullable(byId.get(id));
    }

    public boolean contains(String id) {
        return byId.containsKey(id);
    }

    public int size() {
        return entries.size();
    }
}
