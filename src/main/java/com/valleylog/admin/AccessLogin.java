package com.valleylog.admin;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;

import java.util.Collection;

/** Cloudflare Access가 요청에 붙이는 로그인을 확인한다. 운영자 사이트가 터널에만 기대지 않게 한다. */
@Component
@EnableConfigurationProperties(AdminProperties.class)
class AccessLogin {

    static final String HEADER = "Cf-Access-Jwt-Assertion";

    private static final Logger log = LoggerFactory.getLogger(AccessLogin.class);

    private final AdminProperties properties;
    /** 로그인이 설정되지 않았으면 null. */
    private final NimbusJwtDecoder decoder;

    AccessLogin(AdminProperties properties) {
        this.properties = properties;
        this.decoder = properties.loginConfigured() ? decoder(properties) : null;
    }

    private static NimbusJwtDecoder decoder(AdminProperties properties) {
        // 처음 쓸 때 키를 가져오고, Cloudflare가 키를 바꾸면 다시 가져온다. RS256만 받는다.
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(properties.issuer() + "/cdn-cgi/access/certs").build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(properties.issuer()),
                new JwtClaimValidator<Collection<String>>("aud", aud -> aud != null && aud.contains(properties.audience()))));
        return decoder;
    }

    /** 토큰이 들어올 수 있는 사람의 유효한 로그인인지. */
    boolean accepts(String token) {
        if (decoder == null || token == null || token.isBlank()) {
            return false;
        }
        try {
            Jwt jwt = decoder.decode(token);
            String email = jwt.getClaimAsString("email");
            return email != null && properties.emails().stream().anyMatch(e -> e.strip().equalsIgnoreCase(email));
        } catch (JwtException e) {
            log.warn("Refused a login to the operator's site: {}", e.getMessage());
            return false;
        }
    }
}
