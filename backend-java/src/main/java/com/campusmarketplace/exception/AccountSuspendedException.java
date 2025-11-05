package com.campusmarketplace.exception;

public class AccountSuspendedException extends RuntimeException {
    public AccountSuspendedException() { super(); }
    public AccountSuspendedException(String message) { super(message); }
}
