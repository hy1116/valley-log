package com.valleylog.farm;

import java.time.Instant;
import java.util.UUID;

import com.valleylog.progress.SaveProgress;

/**
 * @param progress null until the first snapshot arrives
 */
public record FarmView(UUID id, String name, Instant lastCapturedAt, Instant lastReceivedAt, SaveProgress progress) {}
