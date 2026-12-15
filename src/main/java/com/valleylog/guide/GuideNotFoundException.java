package com.valleylog.guide;

public class GuideNotFoundException extends RuntimeException {

    public GuideNotFoundException() {
        super("Guide not found");
    }
}
