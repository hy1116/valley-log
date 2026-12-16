package com.valleylog.mod;

import java.nio.file.Path;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param distDir   SMAPI의 ModBuildConfig가 만든 모드 zip({@code ValleyLog *.zip})이 있는 폴더.
 *                  가장 높은 버전을 개인용 다운로드의 템플릿으로 쓴다
 * @param publicUrl 모드의 config.json에 쓰는 서버 URL. 비어 있으면 요청에서 알아낸다
 */
@ConfigurationProperties("valleylog.mod")
public record ModProperties(Path distDir, String publicUrl) {

    public ModProperties {
        distDir = distDir == null ? Path.of("mod/dist") : distDir;
    }
}
