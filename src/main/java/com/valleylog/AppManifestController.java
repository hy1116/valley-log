package com.valleylog;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 사이트를 앱으로 설치할 때 쓰는 웹 앱 매니페스트.
 * 홈 화면 앱은 매니페스트의 start_url 로 열리므로, 농장 페이지는 {@code ?start=/farms/<id>/<section>} 을 붙여 부른다
 * (public/app-manifest.js, appInstall.ts). 그러면 iPhone 에서 농장 화면을 홈 화면에 추가했을 때 그 농장으로 열린다.
 * iPhone 의 홈 화면 앱은 Safari 와 저장소를 나눠 쓰지 않아서, 첫 화면으로 열리면 최근 농장도 없다.
 */
@RestController
class AppManifestController {

    /** 농장과 섹션까지만 시작 주소로 쓴다. 다른 값은 첫 화면으로 둔다. */
    private static final Pattern FARM_START = Pattern.compile("/farms/[0-9a-fA-F-]{36}(/[a-z0-9-]{1,40})?");

    @GetMapping("/manifest.json")
    ResponseEntity<Map<String, Object>> manifest(@RequestParam(name = "start", required = false) String start) {
        var body = new LinkedHashMap<String, Object>();
        body.put("id", "/");
        body.put("name", "Valley Log");
        body.put("short_name", "Valley Log");
        body.put("description", "스타듀밸리 진행도를 실시간으로 보는 비공식 트래커");
        body.put("lang", "ko");
        body.put("start_url", startUrl(start));
        body.put("scope", "/");
        body.put("display", "standalone");
        body.put("background_color", "#ffffff");
        body.put("theme_color", "#ffffff");
        body.put("icons", List.of(
                Map.of("src", "/icon-192.png", "sizes", "192x192", "type", "image/png"),
                Map.of("src", "/icon-512.png", "sizes", "512x512", "type", "image/png"),
                Map.of("src", "/icon-maskable-512.png", "sizes", "512x512", "type", "image/png", "purpose", "maskable")));
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/manifest+json"))
                .cacheControl(CacheControl.maxAge(Duration.ofMinutes(10)).cachePublic())
                .body(body);
    }

    static String startUrl(String start) {
        if (start == null) {
            return "/";
        }
        var matcher = FARM_START.matcher(start);
        return matcher.lookingAt() ? matcher.group() : "/";
    }
}
