package com.valleylog.admin;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Cloudflare Access 뒤에 있는 운영자 사이트. issuer, audience, emails가 모두 있어야 들어갈 수 있다.
 * 저장소 밖, 앱이 실행되는 폴더의 config/application.properties에 설정한다.
 *
 * @param host     운영자 사이트를 내보내는 호스트 이름. 다른 호스트에서는 없는 사이트다
 * @param issuer   Access 팀의 주소, https://(team).cloudflareaccess.com
 * @param audience Access 애플리케이션의 audience(AUD) 태그
 * @param emails   Access 정책을 통과한 사람 중 들어올 수 있는 이메일
 */
@ConfigurationProperties("valleylog.admin")
record AdminProperties(@DefaultValue("") String host, @DefaultValue("") String issuer, @DefaultValue("") String audience,
                       @DefaultValue List<String> emails) {

    boolean loginConfigured() {
        return !issuer.isBlank() && !audience.isBlank() && emails.stream().anyMatch(e -> !e.isBlank());
    }
}
