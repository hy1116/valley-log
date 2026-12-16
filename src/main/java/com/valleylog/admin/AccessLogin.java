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

/** Checks the login Cloudflare Access adds to requests, so that the operator's site does not rely on the tunnel alone. */
@Component
@EnableConfigurationProperties(AdminProperties.class)
class AccessLogin {

    static final String HEADER = "Cf-Access-Jwt-Assertion";

    private static final Logger log = LoggerFactory.getLogger(AccessLogin.class);

    private final AdminProperties properties;
    /** Null when the login is not set up. */
    private final NimbusJwtDecoder decoder;

    AccessLogin(AdminProperties properties) {
        this.properties = properties;
        this.decoder = properties.loginConfigured() ? decoder(properties) : null;
    }

    private static NimbusJwtDecoder decoder(AdminProperties properties) {
        // Fetches the keys on first use, and again when Cloudflare changes them. Only RS256 is accepted.
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(properties.issuer() + "/cdn-cgi/access/certs").build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(properties.issuer()),
                new JwtClaimValidator<Collection<String>>("aud", aud -> aud != null && aud.contains(properties.audience()))));
        return decoder;
    }

    /** Whether the token is a valid login of someone who may enter. */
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
