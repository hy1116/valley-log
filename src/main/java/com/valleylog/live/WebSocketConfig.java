package com.valleylog.live;

import org.springframework.beans.factory.DisposableBean;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * {@code /ws}의 WebSocket 위에서 도는 STOMP. 브라우저는 {@code /topic/farms/{farmId}}를 구독하고, 그 농장의
 * 상태가 바뀔 때마다 {@link com.valleylog.farm.FarmView}를 받는다. 클라이언트는 구독만 할 수 있다.
 */
@Configuration(proxyBeanMethods = false)
@EnableWebSocketMessageBroker
@EnableConfigurationProperties(LiveProperties.class)
class WebSocketConfig implements WebSocketMessageBrokerConfigurer, DisposableBean {

    private static final long HEARTBEAT_MILLIS = 10_000;

    private final LiveProperties properties;
    private final ThreadPoolTaskScheduler heartbeatScheduler = new ThreadPoolTaskScheduler();

    WebSocketConfig(LiveProperties properties) {
        this.properties = properties;
        heartbeatScheduler.setPoolSize(1);
        heartbeatScheduler.setThreadNamePrefix("ws-heartbeat-");
        heartbeatScheduler.initialize();
    }

    @Override
    public void destroy() {
        heartbeatScheduler.shutdown();
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOriginPatterns(properties.allowedOrigins().toArray(String[]::new));
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // 하트비트로 Cloudflare 같은 프록시(약 100초 동안 조용하면 끊는다)를 지나는 쉬는 연결을 유지한다.
        registry.enableSimpleBroker(FarmTopics.PREFIX)
                .setHeartbeatValue(new long[] {HEARTBEAT_MILLIS, HEARTBEAT_MILLIS})
                .setTaskScheduler(heartbeatScheduler);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new SubscribeOnlyInterceptor());
    }
}
