package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.Test;

class FarmPhotosTest {

    static byte[] image(String format, int width, int height) throws IOException {
        var out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB), format, out);
        return out.toByteArray();
    }

    @Test
    void takesOnlyJpegsOfAReasonableSize() throws IOException {
        assertThatCode(() -> FarmPhotos.requireJpeg(image("jpg", 1120, 744))).doesNotThrowAnyException();

        refused(image("png", 10, 10));
        refused(image("jpg", FarmPhotos.MAX_SIDE + 1, 10));
        refused(new byte[0]);
        refused("<html>".getBytes(StandardCharsets.UTF_8));
        refused(Arrays.copyOf(image("jpg", 10, 10), 4));
        refused(Arrays.copyOf(image("jpg", 10, 10), FarmPhotos.MAX_BYTES + 1));
    }

    private static void refused(byte[] image) {
        assertThatThrownBy(() -> FarmPhotos.requireJpeg(image)).isInstanceOf(InvalidPhotoException.class);
    }
}
