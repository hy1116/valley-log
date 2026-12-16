package com.valleylog.farm;

public class NotFarmOwnerException extends RuntimeException {

    public NotFarmOwnerException() {
        super("Only the farm's owner can do this");
    }
}
