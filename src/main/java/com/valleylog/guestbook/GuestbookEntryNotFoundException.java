package com.valleylog.guestbook;

public class GuestbookEntryNotFoundException extends RuntimeException {

    public GuestbookEntryNotFoundException() {
        super("Guestbook entry not found");
    }
}
