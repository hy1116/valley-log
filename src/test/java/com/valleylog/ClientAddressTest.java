package com.valleylog;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.filter.ForwardedHeaderFilter;

import jakarta.servlet.http.HttpServletRequest;

class ClientAddressTest {

    /** 실행 중인 앱처럼 Spring의 전달 헤더 처리를 거친 뒤에 보이는 주소. */
    private static String address(String remote, String cloudflare, String forwardedFor) throws Exception {
        var request = new MockHttpServletRequest();
        request.setRemoteAddr(remote);
        if (cloudflare != null) request.addHeader("CF-Connecting-IP", cloudflare);
        if (forwardedFor != null) request.addHeader("X-Forwarded-For", forwardedFor);
        var chain = new MockFilterChain();
        new ForwardedHeaderFilter().doFilter(request, new MockHttpServletResponse(), chain);
        return ClientAddress.of((HttpServletRequest) chain.getRequest());
    }

    @Test
    void ignoresForwardedForWhichVisitorsCanForge() throws Exception {
        assertThat(address("127.0.0.1", "9.9.9.9", "1.2.3.4, 9.9.9.9")).isEqualTo("9.9.9.9");
        assertThat(address("10.0.0.5", null, "1.2.3.4")).isEqualTo("10.0.0.5");
    }

    @Test
    void trustsCloudflaresHeaderOnlyFromTheLocalTunnel() throws Exception {
        assertThat(address("10.0.0.5", "9.9.9.9", null)).isEqualTo("10.0.0.5");
    }

    @Test
    void countsAnIpv6NetworkAsOneVisitor() throws Exception {
        String first = address("127.0.0.1", "2001:db8:1:2::1", null);
        assertThat(address("127.0.0.1", "2001:db8:1:2:ffff::9", null)).isEqualTo(first);
        assertThat(address("127.0.0.1", "2001:db8:1:3::1", null)).isNotEqualTo(first);
    }
}
