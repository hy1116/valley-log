package com.valleylog;

import java.io.IOException;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/** 브라우저가 이 사이트의 스크립트만 불러오고, 다른 사이트 안에 이 사이트를 띄우지 않게 한다. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class SecurityHeadersFilter extends OncePerRequestFilter {

    // React는 인라인 스타일을 쓴다. Cloudflare는 페이지에 자체 스크립트를 조금 넣고, 여기서 찾은 nonce를 붙인다.
    private static final String CSP = "default-src 'self'; script-src 'self' 'nonce-%s'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
            + "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        response.setHeader("Content-Security-Policy", CSP.formatted(SecretTokens.newToken()));
        response.setHeader("X-Frame-Options", "DENY");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
        // 일반 http에서는 브라우저가 무시하므로 localhost에는 영향이 없다.
        response.setHeader("Strict-Transport-Security", "max-age=15552000");
        chain.doFilter(request, response);
    }
}
