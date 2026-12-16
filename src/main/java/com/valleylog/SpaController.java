package com.valleylog;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** Serves the React app for its client-side routes so they survive a page reload or a shared link. */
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
