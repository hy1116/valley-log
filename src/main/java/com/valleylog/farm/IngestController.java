package com.valleylog.farm;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.valleylog.save.SaveFileParser;

import jakarta.validation.Valid;

/** Endpoints the SMAPI mod (or a save upload) uses to push farm state. Authenticated by {@link IngestAuthInterceptor}. */
@RestController
@RequestMapping("/api/ingest")
public class IngestController {

    private final FarmService service;
    private final SaveFileParser parser;

    public IngestController(FarmService service, SaveFileParser parser) {
        this.service = service;
        this.parser = parser;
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
}
