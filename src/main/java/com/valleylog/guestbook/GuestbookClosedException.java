package com.valleylog.guestbook;

public class GuestbookClosedException extends RuntimeException {

    public GuestbookClosedException() {
        super("This guestbook takes no entries");
    }
}
