package com.valleylog.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

class AccessLoginTest {

    @Test
    void nobodyGetsInUntilTheLoginIsSetUp() {
        assertThat(new AccessLogin(new AdminProperties("h", "", "", List.of())).accepts("x")).isFalse();
        assertThat(new AdminProperties("h", "https://t.example", "aud", List.of("")).loginConfigured()).isFalse();
        assertThat(new AdminProperties("h", "https://t.example", "", List.of("a@example.com")).loginConfigured()).isFalse();
    }
}
