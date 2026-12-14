package com.valleylog.farm;

import java.util.UUID;

public class FarmNotFoundException extends RuntimeException {

    public FarmNotFoundException(UUID id) {
        super("Farm " + id + " not found");
    }
}
