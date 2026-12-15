package com.valleylog;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.valleylog.farm.IngestAuthInterceptor;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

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
        // Images can be added later, so a missing one must not be cached. Found ones get their own Cache-Control.
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
                return true;
            }
        }).addPathPatterns("/api/item-images/**");
    }

    /** Item images cut from the game by tools/ItemImages; they are not in the repository. */
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        if (!itemImagesDir.isBlank()) {
            registry.addResourceHandler("/api/item-images/**")
                    .addResourceLocations(new FileSystemResource(itemImagesDir + "/"))
                    .setCacheControl(CacheControl.maxAge(Duration.ofDays(1)));
        }
    }
}
