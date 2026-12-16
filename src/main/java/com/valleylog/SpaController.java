package com.valleylog;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** React 앱의 클라이언트 경로에서 앱을 내보내서, 새로고침하거나 공유한 링크로 열어도 동작하게 한다. */
@Controller
class SpaController {

    @GetMapping({"/farms/{farmId}", "/farms/{farmId}/{section}", "/farms/{farmId}/{section}/{itemId}"})
    String farm() {
        return "forward:/index.html";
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
