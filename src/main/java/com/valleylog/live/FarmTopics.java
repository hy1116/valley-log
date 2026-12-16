package com.valleylog.live;

import java.util.UUID;
import java.util.regex.Pattern;

/** 실시간 농장 갱신에 쓰는 토픽 이름. */
final class FarmTopics {

    static final String PREFIX = "/topic";

    private static final Pattern FARM_TOPIC = Pattern.compile(
            "^/topic/farms/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");

    private FarmTopics() {
    }

    static String forFarm(UUID farmId) {
        return PREFIX + "/farms/" + farmId;
    }

    static boolean isFarmTopic(String destination) {
        return destination != null && FARM_TOPIC.matcher(destination).matches();
    }
}
