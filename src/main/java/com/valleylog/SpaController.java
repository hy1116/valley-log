package com.valleylog;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/** React 앱의 클라이언트 경로에서 앱을 내보내서, 새로고침하거나 공유한 링크로 열어도 동작하게 한다. */
@Controller
class SpaController {

    private static final String MANIFEST_HREF = "href=\"/manifest.json\"";

    private final Resource index = new ClassPathResource("static/index.html");

    /**
     * 농장 화면은 매니페스트 링크에 그 농장의 경로를 넣어 내보낸다. iPhone의 홈 화면 앱은 페이지를 열 때 읽은 매니페스트의
     * start_url로 열리므로, 스크립트가 링크를 바꾸기 전에 읽어도 그 농장으로 열리게 한다(AppManifestController).
     * 프론트엔드 없이 빌드했으면(-PskipFrontend) 그대로 넘긴다.
     */
    @GetMapping({"/farms/{farmId}", "/farms/{farmId}/{section}", "/farms/{farmId}/{section}/{itemId}"})
    void farm(HttpServletRequest request, HttpServletResponse response) throws IOException, ServletException {
        if (!index.exists()) {
            request.getRequestDispatcher("/index.html").forward(request, response);
            return;
        }
        var html = withManifestStart(index.getContentAsString(StandardCharsets.UTF_8), request.getRequestURI());
        response.setContentType("text/html;charset=UTF-8");
        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-cache");
        response.getWriter().write(html);
    }

    static String withManifestStart(String html, String path) {
        var start = AppManifestController.startUrl(path);
        if (start.equals("/")) {
            return html;
        }
        return html.replace(MANIFEST_HREF, "href=\"/manifest.json?start=" + URLEncoder.encode(start, StandardCharsets.UTF_8) + "\"");
    }

    @GetMapping({"/guides", "/guides/{guideId}"})
    String guides() {
        return "forward:/index.html";
    }

    @GetMapping({"/app", "/feedback", "/install", "/notices", "/privacy"})
    String page() {
        return "forward:/index.html";
    }
}
