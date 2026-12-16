package com.valleylog.catalog;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.Locale;
import java.util.Map;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** 알려진 SMAPI 모드의 Nexus Mods 페이지 번호. {@code tools/nexus-mods.py}로 만든다. */
@Component
public class NexusMods {

    private final Map<String, Integer> numbers;

    public NexusMods(JsonMapper jsonMapper) {
        try (InputStream in = new ClassPathResource("catalog/nexus-mods.json").getInputStream()) {
            this.numbers = jsonMapper.readValue(in, new TypeReference<>() {});
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to load the Nexus mod list", e);
        }
    }

    /** 모드의 페이지 번호. 목록에 없으면 null. SMAPI 모드 id는 대소문자를 가리지 않는다. */
    public Integer find(String modId) {
        return numbers.get(modId.toLowerCase(Locale.ROOT));
    }
}
