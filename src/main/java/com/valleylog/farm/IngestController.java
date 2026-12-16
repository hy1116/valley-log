package com.valleylog.farm;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.valleylog.AccessLog;
import com.valleylog.mod.ModPackageService;
import com.valleylog.mod.ModPackageService.ModPackage;
import com.valleylog.save.SaveFileParser;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

/** SMAPI 모드(또는 세이브 업로드)가 농장 상태를 보내는 엔드포인트. {@link IngestAuthInterceptor}가 인증한다. */
@RestController
@RequestMapping("/api/ingest")
public class IngestController {

    private final FarmService service;
    private final SaveFileParser parser;
    private final ModPackageService modPackages;
    private final AccessLog accessLog;

    public IngestController(FarmService service, SaveFileParser parser, ModPackageService modPackages, AccessLog accessLog) {
        this.service = service;
        this.parser = parser;
        this.modPackages = modPackages;
        this.accessLog = accessLog;
    }

    public record IngestResult(UUID farmId, boolean applied) {}

    @PutMapping("/snapshot")
    public IngestResult snapshot(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                                 @Valid @RequestBody FarmSnapshot snapshot, HttpServletRequest request) {
        var result = new IngestResult(farmId, service.applySnapshot(farmId, snapshot));
        accessLog.synced(farmId, request);
        return result;
    }

    /** 메인 세이브 파일에서 진행도를 가져온다. 예: 모드를 설치하기 전. */
    @PostMapping("/save")
    public IngestResult save(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                             @RequestParam("file") MultipartFile file, HttpServletRequest request) throws IOException {
        try (InputStream in = file.getInputStream()) {
            var result = new IngestResult(farmId, service.applySnapshot(farmId, parser.parse(in)));
            accessLog.record(AccessLog.Kind.SAVE_UPLOADED, farmId, request, null);
            return result;
        }
    }

    public record NewKey(String ingestToken) {}

    /**
     * 농장 열쇠가 다른 사람 손에 들어갔을 때 바꾼다. 농장에는 계정이 없어서 지금 열쇠를 가진 것이 유일한 증명이다.
     * 운영자는 {@code scripts/reset-farm-key.sh}로 농장을 되찾아 줄 수 있다.
     *
     * @param expected 방문자가 바꾸려는 농장. 실수로 다른 농장의 열쇠를 바꾸지 않게 한다
     */
    @PostMapping("/key")
    public ResponseEntity<NewKey> replaceKey(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                                             @RequestAttribute(IngestAuthInterceptor.TOKEN_ATTRIBUTE) String token,
                                             @RequestParam("farmId") UUID expected, HttpServletRequest request) {
        if (!farmId.equals(expected)) {
            throw new InvalidIngestTokenException();
        }
        String replacement = service.replaceToken(farmId, token);
        accessLog.record(AccessLog.Kind.KEY_REPLACED, farmId, request, null);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new NewKey(replacement));
    }

    /**
     * 이 농장에 맞게 설정된 모드를 내려받는다(config.json에 서버 URL과 수집 토큰이 들어 있다).
     * 응답에 비밀 토큰이 있어서 캐시하거나 링크로 걸 수 없도록 POST를 쓴다.
     */
    @PostMapping("/mod-package")
    public ResponseEntity<byte[]> modPackage(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                                             @RequestAttribute(IngestAuthInterceptor.TOKEN_ATTRIBUTE) String token,
                                             HttpServletRequest request) {
        String serverUrl = modPackages.serverUrl(ServletUriComponentsBuilder.fromCurrentContextPath().toUriString());
        ModPackage modPackage = modPackages.build(serverUrl, token, farmId);
        accessLog.modDownloaded(farmId, request, modPackage.installId());
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("ValleyLog.zip").build().toString())
                .header("X-Install-Id", modPackage.installId())
                .cacheControl(CacheControl.noStore())
                .body(modPackage.zip());
    }
}
