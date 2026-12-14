package com.valleylog.farm;

import java.time.Instant;
import java.util.UUID;

/** Published after a new snapshot has been committed for a farm. */
public record FarmUpdatedEvent(UUID farmId, Instant capturedAt) {}
