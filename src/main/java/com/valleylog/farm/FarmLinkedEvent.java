package com.valleylog.farm;

import java.util.UUID;

/** Published once per farm, when the game first sent data for it. */
public record FarmLinkedEvent(UUID farmId) {}
