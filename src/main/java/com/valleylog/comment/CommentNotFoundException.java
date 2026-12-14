package com.valleylog.comment;

public class CommentNotFoundException extends RuntimeException {

    public CommentNotFoundException() {
        super("Comment or catalog entry not found");
    }
}
