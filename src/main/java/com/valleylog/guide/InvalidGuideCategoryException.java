package com.valleylog.guide;

public class InvalidGuideCategoryException extends RuntimeException {

    public InvalidGuideCategoryException(String category) {
        super("Unknown guide category: " + category);
    }
}
