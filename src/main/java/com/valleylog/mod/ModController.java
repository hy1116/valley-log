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
 * Public mod downloads that hold no secrets. The preconfigured package with the farm's token is
 * {@code POST /api/ingest/mod-package}.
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

    /** The latest mod without config.json, to extract over an installed one. */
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
