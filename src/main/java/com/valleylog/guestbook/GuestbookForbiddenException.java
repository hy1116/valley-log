package com.valleylog.guestbook;

public class GuestbookForbiddenException extends RuntimeException {

    public GuestbookForbiddenException() {
        super("Not allowed to change this guestbook");
    }
}
