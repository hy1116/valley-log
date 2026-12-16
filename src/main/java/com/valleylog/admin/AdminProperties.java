package com.valleylog.admin;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * The operator's site, behind Cloudflare Access. Without all of issuer, audience and emails nobody gets in. They are
 * set outside the repository, in config/application.properties of the directory the app runs in.
 *
 * @param host     host name that serves the operator's site; every other host does not know it
 * @param issuer   the Access team's address, https://(team).cloudflareaccess.com
 * @param audience the Access application's audience (AUD) tag
 * @param emails   who may enter, besides passing the Access policy
 */
@ConfigurationProperties("valleylog.admin")
record AdminProperties(@DefaultValue("") String host, @DefaultValue("") String issuer, @DefaultValue("") String audience,
                       @DefaultValue List<String> emails) {

    boolean loginConfigured() {
        return !issuer.isBlank() && !audience.isBlank() && emails.stream().anyMatch(e -> !e.isBlank());
    }
}
