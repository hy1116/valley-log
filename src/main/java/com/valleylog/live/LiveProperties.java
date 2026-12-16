package com.valleylog.live;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param allowedOrigins WebSocket을 열 수 있는 origin 패턴(브라우저의 동일 출처 보호)
 */
@ConfigurationProperties("valleylog.live")
public record LiveProperties(List<String> allowedOrigins) {

    public LiveProperties {
        allowedOrigins = allowedOrigins == null ? List.of() : List.copyOf(allowedOrigins);
    }
}
