package com.valleylog.live;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;
import org.springframework.web.socket.messaging.SessionUnsubscribeEvent;

/**
 * 어느 농장 토픽을 지금 누가 구독하고 있는지 센다. 아무도 보지 않는 농장은 갱신을 만들어 보낼 필요가 없다.
 * 방문자에게는 로그인이 없어서 {@code SimpUserRegistry}로는 알 수 없으므로 세션 이벤트로 직접 센다.
 */
@Component
class FarmWatchers {

    /** 세션 id → 구독 id → 농장. */
    private final Map<String, Map<String, UUID>> sessions = new ConcurrentHashMap<>();
    private final Map<UUID, Integer> counts = new ConcurrentHashMap<>();

    boolean isWatched(UUID farmId) {
        return counts.containsKey(farmId);
    }

    @EventListener
    void onSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor headers = StompHeaderAccessor.wrap(event.getMessage());
        String destination = headers.getDestination();
        if (headers.getSessionId() == null || headers.getSubscriptionId() == null || !FarmTopics.isFarmTopic(destination)) {
            return;
        }
        UUID farmId = UUID.fromString(destination.substring(destination.lastIndexOf('/') + 1));
        UUID replaced = sessions.computeIfAbsent(headers.getSessionId(), id -> new ConcurrentHashMap<>())
                .put(headers.getSubscriptionId(), farmId);
        if (replaced != null) {
            release(replaced);
        }
        counts.merge(farmId, 1, Integer::sum);
    }

    @EventListener
    void onUnsubscribe(SessionUnsubscribeEvent event) {
        StompHeaderAccessor headers = StompHeaderAccessor.wrap(event.getMessage());
        Map<String, UUID> subscriptions = headers.getSessionId() == null ? null : sessions.get(headers.getSessionId());
        UUID farmId = subscriptions == null || headers.getSubscriptionId() == null
                ? null : subscriptions.remove(headers.getSubscriptionId());
        if (farmId != null) {
            release(farmId);
        }
    }

    @EventListener
    void onDisconnect(SessionDisconnectEvent event) {
        Map<String, UUID> subscriptions = sessions.remove(event.getSessionId());
        if (subscriptions != null) {
            subscriptions.values().forEach(this::release);
        }
    }

    private void release(UUID farmId) {
        counts.computeIfPresent(farmId, (id, count) -> count > 1 ? count - 1 : null);
    }
}
