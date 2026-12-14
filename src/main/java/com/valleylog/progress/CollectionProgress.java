package com.valleylog.progress;

import java.util.List;

/** How many entries of a collection are done, and which ones (catalog ids, in catalog order). */
public record CollectionProgress(int completed, int total, List<String> completedIds) {

    public static CollectionProgress of(List<String> completedIds, int total) {
        return new CollectionProgress(completedIds.size(), total, List.copyOf(completedIds));
    }

    public boolean isComplete() {
        return completed >= total;
    }
}
