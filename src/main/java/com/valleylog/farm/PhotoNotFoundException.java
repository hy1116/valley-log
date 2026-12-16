package com.valleylog.farm;

public class PhotoNotFoundException extends RuntimeException {

    public PhotoNotFoundException() {
        super("This farm has no photo");
    }
}
