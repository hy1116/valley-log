package com.valleylog;

import jakarta.servlet.http.HttpServletRequest;

/** The visitor's address, for rate limits; behind the local Cloudflare tunnel, the one Cloudflare reports. */
public final class ClientAddress {

    private ClientAddress() {
    }

    public static String of(HttpServletRequest request) {
        String remote = request.getRemoteAddr();
        String viaCloudflare = request.getHeader("CF-Connecting-IP");
        if (viaCloudflare != null && !viaCloudflare.isBlank() && isLoopback(remote)) {
            return viaCloudflare.strip();
        }
        return remote;
    }

    private static boolean isLoopback(String address) {
        return address != null && (address.startsWith("127.") || address.equals("::1") || address.equals("0:0:0:0:0:0:0:1"));
    }
}
