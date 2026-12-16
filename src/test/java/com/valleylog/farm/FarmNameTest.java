package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class FarmNameTest {

    @Test
    void keepsOrdinaryNames() {
        assertThat(FarmService.cleanName("도토리 농장 🌰")).isEqualTo("도토리 농장 🌰");
        assertThat(FarmService.cleanName("  Mint\n\t Farm ")).isEqualTo("Mint Farm");
    }

    @Test
    void treatsNamesThatLookEmptyAsNone() {
        for (String name : new String[] {null, "", "  \n", "\u200B\u200D", "\u3164", "\u00A0\u3000"}) {
            assertThat(FarmService.cleanName(name)).isNull();
        }
    }

    @Test
    void removesCharactersThatReverseTheText() {
        assertThat(FarmService.cleanName("\u202EMint")).isEqualTo("Mint");
    }
}
