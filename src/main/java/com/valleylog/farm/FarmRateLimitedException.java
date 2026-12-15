package com.valleylog.farm;

public class FarmRateLimitedException extends RuntimeException {

    public FarmRateLimitedException() {
        super("Too many requests; try again in an hour");
    }
}
