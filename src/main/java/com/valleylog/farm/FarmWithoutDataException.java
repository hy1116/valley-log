package com.valleylog.farm;

public class FarmWithoutDataException extends RuntimeException {

    public FarmWithoutDataException() {
        super("This farm has not received any data yet");
    }
}
