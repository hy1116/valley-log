package com.valleylog.mod;

import java.nio.file.Path;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param distDir   directory holding the mod zip built by SMAPI's ModBuildConfig ({@code ValleyLog *.zip});
 *                  the highest version is used as the template for personalized downloads
 * @param publicUrl server URL written into the mod's config.json; derived from the request when blank
 */
@ConfigurationProperties("valleylog.mod")
public record ModProperties(Path distDir, String publicUrl) {

    public ModProperties {
        distDir = distDir == null ? Path.of("mod/dist") : distDir;
    }
}
