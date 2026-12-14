package com.valleylog.live;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param allowedOrigins origin patterns allowed to open the WebSocket (browser same-origin protection)
 */
@ConfigurationProperties("valleylog.live")
public record LiveProperties(List<String> allowedOrigins) {

    public LiveProperties {
        allowedOrigins = allowedOrigins == null ? List.of() : List.copyOf(allowedOrigins);
    }
}
