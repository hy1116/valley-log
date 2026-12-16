package com.valleylog.farm;

import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import com.valleylog.ClientAddress;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * 요청 본문을 읽기 전에 {@code /api/ingest/**}를 bearer 수집 토큰으로 인증한다.
 * 인증되지 않은 요청은 검증이나 파싱까지 가지 못한다. 세이브 업로드도 받기 전에 여기서 제한한다.
 */
@Component
public class IngestAuthInterceptor implements HandlerInterceptor {

    public static final String FARM_ID_ATTRIBUTE = "valleylog.ingest.farmId";
    public static final String TOKEN_ATTRIBUTE = "valleylog.ingest.token";

    private static final String BEARER = "Bearer ";

    private static final String SAVE_UPLOAD = "/api/ingest/save";

    private final FarmService service;
    private final SaveUploadLimiter saveUploads;

    IngestAuthInterceptor(FarmService service, SaveUploadLimiter saveUploads) {
        this.service = service;
        this.saveUploads = saveUploads;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        String token = authorization != null && authorization.startsWith(BEARER)
                ? authorization.substring(BEARER.length()).trim()
                : null;
        UUID farmId = service.authenticate(token); // InvalidIngestTokenException을 던진다 → 401
        if (request.getRequestURI().startsWith(SAVE_UPLOAD) && !saveUploads.tryAcquire(ClientAddress.of(request))) {
            throw new FarmRateLimitedException();
        }
        request.setAttribute(FARM_ID_ATTRIBUTE, farmId);
        request.setAttribute(TOKEN_ATTRIBUTE, token);
        return true;
    }
}
