package com.valleylog;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.valleylog.farm.IngestAuthInterceptor;

@Configuration(proxyBeanMethods = false)
class WebConfig implements WebMvcConfigurer {

    private final IngestAuthInterceptor ingestAuthInterceptor;
    private final String itemImagesDir;

    WebConfig(IngestAuthInterceptor ingestAuthInterceptor, @Value("${valleylog.item-images.dir:}") String itemImagesDir) {
        this.ingestAuthInterceptor = ingestAuthInterceptor;
        this.itemImagesDir = itemImagesDir;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(ingestAuthInterceptor).addPathPatterns("/api/ingest/**");
    }

    /** Item images cut from the game by tools/item-images.py; they are not in the repository. */
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        if (!itemImagesDir.isBlank()) {
            registry.addResourceHandler("/api/item-images/**")
                    .addResourceLocations(new FileSystemResource(itemImagesDir + "/"))
                    .setCacheControl(CacheControl.maxAge(Duration.ofDays(1)));
        }
    }
}
