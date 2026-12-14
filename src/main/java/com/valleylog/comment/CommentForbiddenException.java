package com.valleylog.comment;

public class CommentForbiddenException extends RuntimeException {

    public CommentForbiddenException() {
        super("Wrong delete token for this comment");
    }
}
