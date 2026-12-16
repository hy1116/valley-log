package com.valleylog.farm;

import java.time.Duration;
import java.util.UUID;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.valleylog.farm.FarmSnapshot.GameDate;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

@RestController
public class FarmPhotoController {

    private final FarmPhotos photos;

    FarmPhotoController(FarmPhotos photos) {
        this.photos = photos;
    }

    public record Off(@NotNull Boolean off) {}

    /** @param date 찍었을 때의 농장 속 날짜. 본문이 사진이라서 주소로 받는다({@code ?year=1&season=fall&day=26}) */
    @PutMapping(path = "/api/ingest/photo", consumes = MediaType.IMAGE_JPEG_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(@RequestAttribute(IngestAuthInterceptor.FARM_ID_ATTRIBUTE) UUID farmId,
                     @Valid @ModelAttribute GameDate date, @RequestBody byte[] image) {
        photos.save(farmId, image, date);
    }

    /** 주소에 사진의 시각이 붙어서, 브라우저는 하루 동안 다시 받지 않아도 된다. 중간 서버는 보관하지 않는다. */
    @GetMapping("/api/farms/{farmId}/photo")
    public ResponseEntity<byte[]> image(@PathVariable UUID farmId) {
        byte[] image = photos.image(farmId);
        return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG)
                .cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePrivate()).body(image);
    }

    @PutMapping("/api/farms/{farmId}/photo/off")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void setOff(@PathVariable UUID farmId, @Valid @RequestBody Off change,
                       @RequestHeader(name = FarmOwners.TOKEN_HEADER, required = false) String ownerToken) {
        photos.setOff(farmId, change.off(), ownerToken);
    }
}
