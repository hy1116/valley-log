package com.valleylog.farm;

import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Authenticates {@code /api/ingest/**} by bearer ingest token before the request body is read,
 * so unauthenticated callers never reach validation or parsing.
 */
@Component
public class IngestAuthInterceptor implements HandlerInterceptor {

    public static final String FARM_ID_ATTRIBUTE = "valleylog.ingest.farmId";
    public static final String TOKEN_ATTRIBUTE = "valleylog.ingest.token";

    private static final String BEARER = "Bearer ";

    private final FarmService service;

    IngestAuthInterceptor(FarmService service) {
        this.service = service;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        String token = authorization != null && authorization.startsWith(BEARER)
                ? authorization.substring(BEARER.length()).trim()
                : null;
        UUID farmId = service.authenticate(token); // throws InvalidIngestTokenException → 401
        request.setAttribute(FARM_ID_ATTRIBUTE, farmId);
        request.setAttribute(TOKEN_ATTRIBUTE, token);
        return true;
    }
}
