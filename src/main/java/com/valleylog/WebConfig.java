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
        // 이미지는 나중에 추가될 수 있으니 없다는 응답을 캐시하면 안 된다. 찾은 이미지에는 별도의 Cache-Control이 붙는다.
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
                return true;
            }
        }).addPathPatterns("/api/item-images/**");
        // 페이지(index.html)는 이름에 해시가 없어서, 캐시해 두면 배포한 뒤에도 예전 화면과 스크립트가 남는다. 매번 확인하게 한다.
        registry.addInterceptor(new HandlerInterceptor() {
            @Override
            public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
                response.setHeader(HttpHeaders.CACHE_CONTROL, "no-cache");
                return true;
            }
        }).addPathPatterns("/", "/index.html");
    }

    /** tools/ItemImages로 게임에서 잘라 낸 아이템 이미지. 저장소에는 없다. */
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        if (!itemImagesDir.isBlank()) {
            registry.addResourceHandler("/api/item-images/**")
                    .addResourceLocations(new FileSystemResource(itemImagesDir + "/"))
                    .setCacheControl(CacheControl.maxAge(Duration.ofDays(1)));
        }
    }
}
