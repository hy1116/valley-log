package com.valleylog.guide;

public class GuideForbiddenException extends RuntimeException {

    public GuideForbiddenException() {
        super("Wrong edit token for this guide");
    }
}
