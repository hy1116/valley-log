package com.valleylog.farm;

public class InvalidIngestTokenException extends RuntimeException {

    public InvalidIngestTokenException() {
        super("Missing or invalid ingest token");
    }
}
