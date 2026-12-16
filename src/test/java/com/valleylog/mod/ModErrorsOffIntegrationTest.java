package com.valleylog.mod;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

import com.valleylog.TestcontainersConfiguration;
import com.valleylog.farm.FarmService;

/** 설정으로 끄면 받지 않는다. */
@SpringBootTest(properties = "valleylog.mod-errors.enabled=false")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ModErrorsOffIntegrationTest {

    @Autowired MockMvcTester mvc;
    @Autowired FarmService farms;
    @Autowired JdbcClient jdbc;

    @Test
    void takesNoErrors() {
        assertThat(mvc.post().uri("/api/ingest/errors").contentType(MediaType.APPLICATION_JSON)
                .header("Authorization", "Bearer " + farms.create(null).ingestToken())
                .content("{\"type\":\"System.Exception\",\"stack\":\"s\",\"modVersion\":\"1.6.0\"}")).hasStatus4xxClientError();
        assertThat(jdbc.sql("SELECT count(*) FROM mod_errors").query(Long.class).single()).isZero();
    }
}
