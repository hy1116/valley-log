package com.valleylog.mod;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Service;

import tools.jackson.databind.json.JsonMapper;

/**
 * 설정 없이 바로 쓸 수 있는 모드 다운로드를 만든다. 빌드된 모드 zip에 서버 URL과 농장의 수집 토큰이 든
 * config.json을 더한다. 토큰은 저장하지 않으므로, 토큰을 제시한 쪽이 요청할 때마다 만든다.
 */
@Service
@EnableConfigurationProperties(ModProperties.class)
public class ModPackageService {

    private static final String MANIFEST = "manifest.json";
    /** 설치 ID에 쓰는 헷갈리지 않는 글자(0/O, 1/I/L 제외). */
    private static final String ID_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String CONFIG = "config.json";

    private final ModProperties properties;
    private final JsonMapper jsonMapper;

    public ModPackageService(ModProperties properties, JsonMapper jsonMapper) {
        this.properties = properties;
        this.jsonMapper = jsonMapper;
    }

    /**
     * 개인용 모드 패키지. {@code installId}는 이 다운로드의 무작위 id다. 모드가 SMAPI 콘솔에 출력하고
     * 스냅샷마다 함께 보내서, 플레이어가 설치본을 구분할 수 있다.
     */
    public record ModPackage(byte[] zip, String installId) {}

    public ModPackage build(String serverUrl, String ingestToken, UUID farmId) {
        String installId = newInstallId();
        byte[] config = jsonMapper.writerWithDefaultPrettyPrinter()
                .writeValueAsBytes(config(serverUrl, ingestToken, farmId, installId));
        return new ModPackage(copyTemplate(findTemplate(), config).zip(), installId);
    }

    /**
     * 설치된 모드를 업데이트할 때 쓰는, config.json이 없는 최신 모드. 기존 폴더 위에 풀면 플레이어의
     * 설정(수집 토큰, 설치 ID, 연결된 세이브)이 남는다. 비밀은 들어 있지 않다.
     *
     * @param version manifest에 적힌 모드 버전. 읽을 수 없으면 null
     */
    public record ModUpdate(byte[] zip, String version) {}

    public ModUpdate update() {
        return copyTemplate(findTemplate(), null);
    }

    /** 서버가 나눠 주는 모드 버전. */
    public String latestVersion() {
        Path template = findTemplate();
        try (InputStream file = Files.newInputStream(template); var in = new ZipInputStream(file)) {
            for (ZipEntry entry; (entry = in.getNextEntry()) != null; ) {
                if (fileName(entry.getName()).equals(MANIFEST)) {
                    return manifestVersion(in.readAllBytes());
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to read mod template " + template, e);
        }
        throw new ModPackageUnavailableException("The mod template " + template.getFileName() + " has no manifest.json");
    }

    /** 템플릿에서 config.json을 빼고 복사한다. {@code config}가 주어지면 모드 폴더에 넣는다. */
    private ModUpdate copyTemplate(Path template, byte[] config) {
        var buffer = new ByteArrayOutputStream();
        String version = null;
        try (InputStream file = Files.newInputStream(template);
             var in = new ZipInputStream(file);
             var out = new ZipOutputStream(buffer)) {
            String modFolder = null;
            for (ZipEntry entry; (entry = in.getNextEntry()) != null; ) {
                String name = entry.getName();
                if (fileName(name).equals(CONFIG)) {
                    continue; // 개인용으로 만들거나, 설치된 모드의 것을 유지한다
                }
                byte[] content = in.readAllBytes();
                if (fileName(name).equals(MANIFEST)) {
                    modFolder = name.substring(0, name.length() - MANIFEST.length());
                    version = manifestVersion(content);
                }
                out.putNextEntry(new ZipEntry(name));
                out.write(content);
                out.closeEntry();
            }
            if (modFolder == null) {
                throw new ModPackageUnavailableException("The mod template " + template.getFileName() + " has no manifest.json");
            }
            if (config != null) {
                out.putNextEntry(new ZipEntry(modFolder + CONFIG));
                out.write(config);
                out.closeEntry();
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Failed to build mod package from " + template, e);
        }
        return new ModUpdate(buffer.toByteArray(), version);
    }

    private String manifestVersion(byte[] manifest) {
        try {
            var version = jsonMapper.readTree(manifest).get("Version");
            return version == null || !version.isString() ? null : version.asString();
        } catch (RuntimeException e) {
            return null; // SMAPI는 manifest의 주석과 끝 쉼표를 허용한다. 버전은 참고용일 뿐이다
        }
    }

    static String newInstallId() {
        StringBuilder id = new StringBuilder("VL-");
        for (int i = 0; i < 8; i++) {
            if (i == 4) id.append('-');
            id.append(ID_ALPHABET.charAt(RANDOM.nextInt(ID_ALPHABET.length())));
        }
        return id.toString();
    }

    /** 패키지에 쓸 서버 URL: 설정된 공개 URL, 없으면 주어진 대체값. */
    public String serverUrl(String requestBaseUrl) {
        String configured = properties.publicUrl();
        return configured == null || configured.isBlank() ? requestBaseUrl : configured;
    }

    private static Map<String, Object> config(String serverUrl, String ingestToken, UUID farmId, String installId) {
        // 속성 이름은 모드의 ModConfig와 같다(SMAPI는 대소문자를 가리지 않고 읽는다).
        Map<String, Object> config = new LinkedHashMap<>();
        config.put("Enabled", true);
        config.put("ServerUrl", serverUrl);
        config.put("IngestToken", ingestToken);
        config.put("FarmId", farmId.toString());
        config.put("InstallId", installId);
        config.put("ShareModList", true);
        config.put("SyncIntervalSeconds", 5);
        return config;
    }

    private Path findTemplate() {
        Path dir = properties.distDir();
        if (!Files.isDirectory(dir)) {
            throw new ModPackageUnavailableException("The mod has not been built on this server yet");
        }
        try (Stream<Path> files = Files.list(dir)) {
            return files
                    .filter(p -> fileName(p.toString()).startsWith("ValleyLog") && p.toString().endsWith(".zip"))
                    .max(Comparator.comparing(ModPackageService::version, Arrays::compare)
                            .thenComparing(ModPackageService::lastModified))
                    .orElseThrow(() -> new ModPackageUnavailableException("The mod has not been built on this server yet"));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** "ValleyLog 1.10.0.zip"에 있는 숫자. 파일 시각으로는 최신을 알 수 없다. git clone이 모두 현재 시각으로 바꾸기 때문이다. */
    private static int[] version(Path path) {
        return Pattern.compile("\\d{1,9}").matcher(fileName(path.toString())).results()
                .mapToInt(m -> Integer.parseInt(m.group())).toArray();
    }

    private static FileTime lastModified(Path path) {
        try {
            return Files.getLastModifiedTime(path);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String fileName(String path) {
        int slash = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
        return path.substring(slash + 1);
    }
}
