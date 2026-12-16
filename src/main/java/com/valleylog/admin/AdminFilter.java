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
 * Keeps the operator's site apart: it exists only on its own host, where nothing is served without a login. Requests
 * that passed are marked, and {@link AdminController} answers only those.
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
        // The login is a cookie, so other sites could make the operator's browser send requests: changes must come from here.
        if (!request.getMethod().equals("GET") && !request.getMethod().equals("HEAD")
                && !("https://" + properties.host()).equalsIgnoreCase(request.getHeader(HttpHeaders.ORIGIN))) {
            response.sendError(HttpStatus.FORBIDDEN.value());
            return;
        }
        request.setAttribute(LOGGED_IN, true);
        if (path.startsWith(API) || path.startsWith("/assets/") || path.equals("/favicon.svg")) {
            chain.doFilter(request, response);
        } else if (path.startsWith("/api/") || path.equals("/ws")) {
            response.sendError(HttpStatus.NOT_FOUND.value());
        } else {
            request.getRequestDispatcher(PAGE).forward(request, response);
        }
    }

    /** By the Host header itself: visitors can make up X-Forwarded-Host, which Spring's request wrapper reports. */
    private boolean isAdminHost(HttpServletRequest request) {
        ServletRequest connection = request;
        while (connection instanceof ServletRequestWrapper wrapper) {
            connection = wrapper.getRequest();
        }
        String host = ((HttpServletRequest) connection).getHeader(HttpHeaders.HOST);
        return host != null && !properties.host().isBlank() && host.replaceFirst(":\\d+$", "").equalsIgnoreCase(properties.host());
    }
}
