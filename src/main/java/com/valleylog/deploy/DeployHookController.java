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
 * GitHub의 push 웹훅. main에 push되면 파일만 건드린다. launchd가 그 파일을 지켜보다가 배포
 * (scripts/auto-deploy.sh)를 별도 작업으로 실행하므로, 이 앱이 다시 시작돼도 배포는 이어진다.
 * 웹훅 비밀값이 든 배포 폴더를 설정하지 않으면 꺼져 있다.
 */
@RestController
public class DeployHookController {

    static final String SECRET_FILE = "webhook-secret";
    static final String TRIGGER_FILE = "deploy-requested";

    /** push 내용은 훨씬 작다. 더 긴 본문은 잘려서 서명 확인에 실패한다. */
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
