package com.valleylog.deploy;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;
import tools.jackson.databind.json.JsonMapper;

/**
 * GitHub's push webhook. A push to main only touches a file: launchd watches it and runs the deploy as its own job
 * (scripts/auto-deploy.sh), which outlives this app being restarted. Off unless a deploy directory holding the
 * webhook secret is configured.
 */
@RestController
public class DeployHookController {

    static final String SECRET_FILE = "webhook-secret";
    static final String TRIGGER_FILE = "deploy-requested";

    /** Push payloads are far smaller; a longer body is cut off and so fails the signature check. */
    private static final int MAX_BODY = 5 * 1024 * 1024;

    private final String dir;
    private final JsonMapper json;

    public DeployHookController(@Value("${valleylog.deploy.dir:}") String dir, JsonMapper json) {
        this.dir = dir;
        this.json = json;
    }

    @PostMapping("/api/deploy-hook")
    public ResponseEntity<String> push(@RequestHeader(name = "X-Hub-Signature-256", required = false) String signature,
                                       @RequestHeader(name = "X-GitHub-Event", required = false) String event,
                                       HttpServletRequest request) throws IOException {
        if (dir.isBlank() || !Files.isRegularFile(Path.of(dir, SECRET_FILE))) {
            return ResponseEntity.notFound().build();
        }
        String secret = Files.readString(Path.of(dir, SECRET_FILE)).strip();
        if (secret.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (signature == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        byte[] body = request.getInputStream().readNBytes(MAX_BODY);
        if (!MessageDigest.isEqual(sign(secret, body).getBytes(StandardCharsets.UTF_8),
                signature.getBytes(StandardCharsets.UTF_8))) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        if (!"push".equals(event) || !"refs/heads/main".equals(json.readTree(body).path("ref").asString(""))) {
            return ResponseEntity.ok("ignored");
        }
        Files.writeString(Path.of(dir, TRIGGER_FILE), Instant.now().toString());
        return ResponseEntity.accepted().body("deploy requested");
    }

    static String sign(String secret, byte[] body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return "sha256=" + HexFormat.of().formatHex(mac.doFinal(body));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
