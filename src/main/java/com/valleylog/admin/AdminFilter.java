package com.valleylog.admin;

import java.io.IOException;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletRequestWrapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * 운영자 사이트를 따로 떼어 둔다. 전용 호스트에만 있고, 로그인 없이는 아무것도 내보내지 않는다.
 * 통과한 요청에는 표시를 남기고, {@link AdminController}는 그런 요청에만 답한다.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 10)
class AdminFilter extends OncePerRequestFilter {

    static final String LOGGED_IN = AdminFilter.class.getName() + ".loggedIn";
    static final String API = "/api/admin/";
    private static final String PAGE = "/admin.html";

    private final AdminProperties properties;
    private final AccessLogin login;

    AdminFilter(AdminProperties properties, AccessLogin login) {
        this.properties = properties;
        this.login = login;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        if (!isAdminHost(request)) {
            if (path.startsWith(API) || path.equals(PAGE)) {
                response.sendError(HttpStatus.NOT_FOUND.value());
                return;
            }
            chain.doFilter(request, response);
            return;
        }
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
        response.setHeader("X-Robots-Tag", "noindex");
        if (!login.accepts(request.getHeader(AccessLogin.HEADER))) {
            response.setStatus(HttpStatus.FORBIDDEN.value());
            response.setContentType("text/plain;charset=UTF-8");
            response.getWriter().write("로그인이 필요해요.");
            return;
        }
        // 로그인은 쿠키라서 다른 사이트가 운영자의 브라우저로 요청을 보낼 수 있다. 변경 요청은 이 사이트에서 와야 한다.
        if (!request.getMethod().equals("GET") && !request.getMethod().equals("HEAD")
                && !("https://" + properties.host()).equalsIgnoreCase(request.getHeader(HttpHeaders.ORIGIN))) {
            response.sendError(HttpStatus.FORBIDDEN.value());
            return;
        }
        request.setAttribute(LOGGED_IN, true);
        if (path.startsWith(API) || path.startsWith("/assets/") || path.equals("/favicon.svg") || path.equals("/theme.js")) {
            chain.doFilter(request, response);
        } else if (path.startsWith("/api/") || path.equals("/ws")) {
            response.sendError(HttpStatus.NOT_FOUND.value());
        } else {
            request.getRequestDispatcher(PAGE).forward(request, response);
        }
    }

    /** Host 헤더 자체로 판단한다. Spring의 요청 래퍼가 알려 주는 X-Forwarded-Host는 방문자가 지어낼 수 있다. */
    private boolean isAdminHost(HttpServletRequest request) {
        ServletRequest connection = request;
        while (connection instanceof ServletRequestWrapper wrapper) {
            connection = wrapper.getRequest();
        }
        String host = ((HttpServletRequest) connection).getHeader(HttpHeaders.HOST);
        return host != null && !properties.host().isBlank() && host.replaceFirst(":\\d+$", "").equalsIgnoreCase(properties.host());
    }
}
