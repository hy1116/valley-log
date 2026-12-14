package com.valleylog;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import com.valleylog.farm.IngestAuthInterceptor;

@Configuration(proxyBeanMethods = false)
class WebConfig implements WebMvcConfigurer {

    private final IngestAuthInterceptor ingestAuthInterceptor;

    WebConfig(IngestAuthInterceptor ingestAuthInterceptor) {
        this.ingestAuthInterceptor = ingestAuthInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(ingestAuthInterceptor).addPathPatterns("/api/ingest/**");
    }
}
