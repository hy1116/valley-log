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

import com.valleylog.mod.ModPackageService;
import com.valleylog.mod.ModPackageService.ModPackage;
import com.valleylog.save.SaveFileParser;

import jakarta.validation.Valid;

/** Endpoints the SMAPI mod (or a save upload) uses to push farm state. Authenticated by {@link IngestAuthInterceptor}. */
@RestController
@RequestMapping("/api/ingest")
public class IngestController {

    private final FarmService service;
    private final SaveFileParser parser;
    private final ModPackageService modPackages;

    public IngestController(FarmService service, SaveFileParser parser, ModPackageService modPackages) {
        this.service = service;
        this.parser = parser;
        this.modPackages = modPackages;
    }

    public record IngestResult(UUID farmId, boolean applied) {}

    @PutMapping("/snapshot")
    public IngestResult snapshot(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                                 @Valid @RequestBody FarmSnapshot snapshot) {
        return new IngestResult(farmId, service.applySnapshot(farmId, snapshot));
    }

    /** Imports progress from a main save file, e.g. before the mod is installed. */
    @PostMapping("/save")
    public IngestResult save(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                             @RequestParam("file") MultipartFile file) throws IOException {
        try (InputStream in = file.getInputStream()) {
            return new IngestResult(farmId, service.applySnapshot(farmId, parser.parse(in)));
        }
    }

    /**
     * Downloads the mod preconfigured for this farm (server URL and ingest token in config.json).
     * POST because the response contains the secret token and must not be cached or linked.
     */
    @PostMapping("/mod-package")
    public ResponseEntity<byte[]> modPackage(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                                             @RequestAttribute(IngestAuthInterceptor.TOKEN_ATTRIBUTE) String token) {
        String serverUrl = modPackages.serverUrl(ServletUriComponentsBuilder.fromCurrentContextPath().toUriString());
        ModPackage modPackage = modPackages.build(serverUrl, token, farmId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("ValleyLog.zip").build().toString())
                .header("X-Install-Id", modPackage.installId())
                .cacheControl(CacheControl.noStore())
                .body(modPackage.zip());
    }
}
