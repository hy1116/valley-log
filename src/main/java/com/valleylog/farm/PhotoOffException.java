package com.valleylog.farm;

public class PhotoOffException extends RuntimeException {

    public PhotoOffException() {
        super("The owner turned the farm photo off");
    }
}
