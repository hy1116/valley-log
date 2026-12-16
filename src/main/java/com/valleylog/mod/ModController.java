package com.valleylog.mod;

import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.mod.ModPackageService.ModUpdate;

/**
 * 비밀이 없는 공개 모드 다운로드. 농장 토큰이 미리 설정된 모드는
 * {@code POST /api/ingest/mod-package}에서 받는다.
 */
@RestController
@RequestMapping("/api/mod")
public class ModController {

    private final ModPackageService modPackages;

    public ModController(ModPackageService modPackages) {
        this.modPackages = modPackages;
    }

    public record LatestMod(String version) {}

    @GetMapping("/latest")
    public ResponseEntity<LatestMod> latest() {
        return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(new LatestMod(modPackages.latestVersion()));
    }

    /** 설치된 모드 위에 풀 수 있는, config.json이 없는 최신 모드. */
    @GetMapping("/update")
    public ResponseEntity<byte[]> update() {
        ModUpdate update = modPackages.update();
        String fileName = update.version() == null ? "ValleyLog-update.zip" : "ValleyLog-" + update.version() + "-update.zip";
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(fileName).build().toString())
                .cacheControl(CacheControl.noCache())
                .body(update.zip());
    }
}
