package com.valleylog.farm;

import java.util.UUID;

/** 게임이 농장의 데이터를 처음 보냈을 때 농장마다 한 번 발행한다. */
public record FarmLinkedEvent(UUID farmId) {}
