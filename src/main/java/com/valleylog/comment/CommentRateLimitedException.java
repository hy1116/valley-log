package com.valleylog.comment;

public class CommentRateLimitedException extends RuntimeException {

    public CommentRateLimitedException() {
        super("Too many comments; try again in a minute");
    }
}
