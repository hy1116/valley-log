package com.valleylog.farm;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class OwnerCodesTest {

    private static final String KEY = "vl_key";

    private final UUID farmId = UUID.randomUUID();
    private final FarmOwners owners = mock(FarmOwners.class);
    private final FarmRepository farms = mock(FarmRepository.class);
    private final Clock clock = mock(Clock.class);
    private final OwnerCodes codes = new OwnerCodes(owners, farms, clock);
    private final Instant start = Instant.parse("2026-12-16T10:00:00Z");

    @BeforeEach
    void farmWithKey() {
        Farm farm = mock(Farm.class);
        when(farm.getId()).thenReturn(farmId);
        when(farms.findByIngestTokenHash(IngestTokens.hash(KEY))).thenReturn(Optional.of(farm));
        when(owners.add(farmId)).thenReturn("owner");
        when(clock.instant()).thenReturn(start);
    }

    @Test
    void worksOnce() {
        String code = codes.create(farmId, KEY);
        refused(farmId, "guess");
        refused(UUID.randomUUID(), code);
        assertThat(codes.redeem(farmId, code)).as("wrong tries do not use it up").isEqualTo("owner");
        refused(farmId, code);
        verify(owners, times(1)).add(any());
    }

    @Test
    void onlyTheLastCodeWorks() {
        String first = codes.create(farmId, KEY);
        String second = codes.create(farmId, KEY);
        refused(farmId, first);
        assertThat(codes.redeem(farmId, second)).isEqualTo("owner");
    }

    @Test
    void expires() {
        String code = codes.create(farmId, KEY);
        when(clock.instant()).thenReturn(start.plus(OwnerCodes.VALID));
        refused(farmId, code);

        String inTime = codes.create(farmId, KEY);
        when(clock.instant()).thenReturn(start.plus(OwnerCodes.VALID.multipliedBy(2)).minus(Duration.ofSeconds(1)));
        assertThat(codes.redeem(farmId, inTime)).isEqualTo("owner");
    }

    @Test
    void replacingTheKeyCancelsTheCode() {
        String code = codes.create(farmId, KEY);
        when(farms.findByIngestTokenHash(IngestTokens.hash(KEY))).thenReturn(Optional.empty());
        refused(farmId, code);
        verify(owners, never()).add(any());
    }

    private void refused(UUID farm, String code) {
        assertThatThrownBy(() -> codes.redeem(farm, code)).isInstanceOf(NotFarmOwnerException.class);
    }
}
