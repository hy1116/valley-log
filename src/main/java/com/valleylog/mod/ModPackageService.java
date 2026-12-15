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
 * Builds a mod download that works without setup: the built mod zip plus a config.json holding the
 * server URL and the farm's ingest token. The token is never stored, so packages are built on request
 * by a caller that presents the token.
 */
@Service
@EnableConfigurationProperties(ModProperties.class)
public class ModPackageService {

    private static final String MANIFEST = "manifest.json";
    /** Unambiguous characters for install ids (no 0/O, 1/I/L). */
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
     * A personalized mod package. {@code installId} is a random id for this download; the mod prints it
     * in the SMAPI console and sends it with every snapshot, so players can tell installs apart.
     */
    public record ModPackage(byte[] zip, String installId) {}

    public ModPackage build(String serverUrl, String ingestToken, UUID farmId) {
        String installId = newInstallId();
        byte[] config = jsonMapper.writerWithDefaultPrettyPrinter()
                .writeValueAsBytes(config(serverUrl, ingestToken, farmId, installId));
        return new ModPackage(copyTemplate(findTemplate(), config).zip(), installId);
    }

    /**
     * The latest mod without a config.json, for updating an installed mod: extracted over the existing folder,
     * it keeps the player's config (ingest token, install id, linked save). Holds no secrets.
     *
     * @param version the mod version from its manifest, or null if unreadable
     */
    public record ModUpdate(byte[] zip, String version) {}

    public ModUpdate update() {
        return copyTemplate(findTemplate(), null);
    }

    /** Version of the mod the server hands out. */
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

    /** Copies the template, leaving out its config.json; adds {@code config} in the mod folder when given. */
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
                    continue; // personalized, or kept from the installed mod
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
            return null; // SMAPI allows comments and trailing commas in manifests; the version is only informative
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

    /** Server URL to write into the package: the configured public URL, else the given fallback. */
    public String serverUrl(String requestBaseUrl) {
        String configured = properties.publicUrl();
        return configured == null || configured.isBlank() ? requestBaseUrl : configured;
    }

    private static Map<String, Object> config(String serverUrl, String ingestToken, UUID farmId, String installId) {
        // Property names match ModConfig in the mod (SMAPI reads them case-insensitively).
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

    /** The numbers in "ValleyLog 1.10.0.zip". File times do not tell which is newest: a git clone sets them all to now. */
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
