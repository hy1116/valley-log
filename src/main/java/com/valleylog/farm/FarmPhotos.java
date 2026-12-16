package com.valleylog.farm;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Iterator;
import java.util.UUID;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.valleylog.RateLimiter;
import com.valleylog.farm.FarmSnapshot.GameDate;

/**
 * 모드가 게임 속 하루에 한 번 보내는 농장 사진. 농장마다 최신 한 장만 두고, 농장을 지우면 함께 지워진다.
 * 농장처럼 링크를 아는 사람이면 볼 수 있고, 주인이 끄면 저장된 사진을 지우고 새 사진도 받지 않는다.
 */
@Component
public class FarmPhotos {

    /** 모드가 보내는 사진은 300KB쯤이다. */
    static final int MAX_BYTES = 1024 * 1024;
    /** 모드는 긴 쪽이 2048픽셀을 넘지 않게 찍는다. */
    static final int MAX_SIDE = 2048;
    /** 게임 속 하루는 14분쯤이고, 바로 자면 더 짧다. */
    static final int MAX_PER_HOUR = 20;

    private final JdbcClient jdbc;
    private final FarmOwners owners;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final RateLimiter uploads;

    FarmPhotos(JdbcClient jdbc, FarmOwners owners, ApplicationEventPublisher events, Clock clock) {
        this.jdbc = jdbc;
        this.owners = owners;
        this.events = events;
        this.clock = clock;
        this.uploads = new RateLimiter(clock, MAX_PER_HOUR, Duration.ofHours(1)) {};
    }

    /**
     * @param date       찍었을 때의 농장 속 날짜
     * @param receivedAt 사진이 바뀌면 달라진다. 사이트가 사진 주소에 붙여, 브라우저가 보관한 옛 사진을 쓰지 않게 한다
     */
    public record Photo(GameDate date, Instant receivedAt) {}

    /** @param photo 아직 없거나 껐으면 null */
    record State(boolean off, Photo photo) {}

    /** 농장 열쇠는 부르는 쪽에서 확인했다. */
    @Transactional
    public void save(UUID farmId, byte[] image, GameDate date) {
        // 행을 잠가서, 주인이 끄는 것과 동시에 온 사진이 끈 뒤에 남지 않게 한다.
        boolean off = jdbc.sql("SELECT photo_off FROM farms WHERE id = ? FOR SHARE").param(farmId)
                .query(Boolean.class).optional().orElseThrow(() -> new FarmNotFoundException(farmId));
        if (off) {
            throw new PhotoOffException();
        }
        if (!uploads.tryAcquire(farmId.toString())) {
            throw new FarmRateLimitedException();
        }
        requireJpeg(image);
        Instant now = clock.instant();
        jdbc.sql("""
                INSERT INTO farm_photos (farm_id, image, game_year, game_season, game_day, received_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (farm_id) DO UPDATE SET image = excluded.image, game_year = excluded.game_year,
                    game_season = excluded.game_season, game_day = excluded.game_day, received_at = excluded.received_at""")
                .params(farmId, image, date.year(), date.season(), date.day(), now.atOffset(ZoneOffset.UTC)).update();
        events.publishEvent(new FarmUpdatedEvent(farmId, now));
    }

    @Transactional(readOnly = true)
    public byte[] image(UUID farmId) {
        return jdbc.sql("SELECT image FROM farm_photos WHERE farm_id = ?").param(farmId)
                .query((rs, i) -> rs.getBytes("image")).optional().orElseThrow(PhotoNotFoundException::new);
    }

    @Transactional(readOnly = true)
    State state(UUID farmId) {
        return jdbc.sql("""
                SELECT f.photo_off, p.game_year, p.game_season, p.game_day, p.received_at
                FROM farms f LEFT JOIN farm_photos p ON p.farm_id = f.id WHERE f.id = ?""")
                .param(farmId)
                .query((rs, i) -> new State(rs.getBoolean("photo_off"), rs.getTimestamp("received_at") == null ? null
                        : new Photo(new GameDate(rs.getInt("game_year"), rs.getString("game_season"), rs.getInt("game_day")),
                                rs.getTimestamp("received_at").toInstant())))
                .optional().orElseThrow(() -> new FarmNotFoundException(farmId));
    }

    @Transactional
    public void setOff(UUID farmId, boolean off, String ownerToken) {
        owners.require(farmId, ownerToken);
        jdbc.sql("UPDATE farms SET photo_off = ? WHERE id = ?").params(off, farmId).update();
        if (off) {
            jdbc.sql("DELETE FROM farm_photos WHERE farm_id = ?").param(farmId).update();
        }
        events.publishEvent(new FarmUpdatedEvent(farmId, clock.instant()));
    }

    /** 그림을 다 풀지 않고 앞부분의 형식과 크기만 읽는다. */
    static void requireJpeg(byte[] image) {
        if (image.length > MAX_BYTES) {
            throw new InvalidPhotoException("The photo is larger than " + MAX_BYTES + " bytes");
        }
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(image))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
            while (readers.hasNext()) {
                ImageReader reader = readers.next();
                try {
                    if (reader.getFormatName().equalsIgnoreCase("jpeg")) {
                        reader.setInput(in, true, true);
                        if (Math.max(reader.getWidth(0), reader.getHeight(0)) > MAX_SIDE) {
                            throw new InvalidPhotoException("The photo is larger than " + MAX_SIDE + " pixels");
                        }
                        return;
                    }
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException e) {
            // 앞부분이 깨졌다. 아래에서 거절한다.
        }
        throw new InvalidPhotoException("The photo is not a JPEG image");
    }
}
