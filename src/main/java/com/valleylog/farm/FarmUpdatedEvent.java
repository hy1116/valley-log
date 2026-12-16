package com.valleylog.farm;

import java.time.Instant;
import java.util.UUID;

/** 농장의 새 스냅샷이 커밋된 뒤 발행한다. */
public record FarmUpdatedEvent(UUID farmId, Instant capturedAt) {}
