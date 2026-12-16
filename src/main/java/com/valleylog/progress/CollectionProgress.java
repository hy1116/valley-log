package com.valleylog.progress;

import java.util.List;

/** 도감에서 완료한 항목 수와 그 항목들(카탈로그 id, 카탈로그 순서). */
public record CollectionProgress(int completed, int total, List<String> completedIds) {

    public static CollectionProgress of(List<String> completedIds, int total) {
        return new CollectionProgress(completedIds.size(), total, List.copyOf(completedIds));
    }

    public boolean isComplete() {
        return completed >= total;
    }
}
