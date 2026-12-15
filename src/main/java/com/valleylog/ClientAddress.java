package com.valleylog;

import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HexFormat;

import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletRequestWrapper;
import jakarta.servlet.http.HttpServletRequest;

/** The visitor's address, for rate limits; behind the local Cloudflare tunnel, the one Cloudflare reports. */
public final class ClientAddress {

    private ClientAddress() {
    }

    public static String of(HttpServletRequest request) {
        // The connection's own address: Spring's forwarded-header wrapper reports the first X-Forwarded-For entry,
        // which visitors can make up. Cloudflare sets CF-Connecting-IP itself.
        ServletRequest connection = request;
        while (connection instanceof ServletRequestWrapper wrapper) {
            connection = wrapper.getRequest();
        }
        String remote = connection.getRemoteAddr();
        String viaCloudflare = request.getHeader("CF-Connecting-IP");
        if (viaCloudflare != null && !viaCloudflare.isBlank() && isLoopback(remote)) {
            return network(viaCloudflare.strip());
        }
        return network(remote);
    }

    /** One visitor usually holds a whole IPv6 /64 and can switch addresses within it, so those count as one. */
    private static String network(String address) {
        if (address == null || !address.matches("[0-9a-fA-F:.]*:[0-9a-fA-F:.]*")) {
            return address;
        }
        try {
            // An address with a colon is never looked up by name.
            return InetAddress.getByName(address) instanceof Inet6Address v6
                    ? HexFormat.ofDelimiter(":").formatHex(Arrays.copyOf(v6.getAddress(), 8)) + "/64"
                    : address;
        } catch (UnknownHostException e) {
            return address;
        }
    }

    private static boolean isLoopback(String address) {
        return address != null && (address.startsWith("127.") || address.equals("::1") || address.equals("0:0:0:0:0:0:0:1"));
    }
}
