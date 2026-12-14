package com.valleylog.save;

public class SaveParseException extends RuntimeException {

    public SaveParseException(String message) {
        super(message);
    }

    public SaveParseException(String message, Throwable cause) {
        super(message, cause);
    }
}
