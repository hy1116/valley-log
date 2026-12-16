package com.valleylog;

import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HexFormat;

import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletRequestWrapper;
import jakarta.servlet.http.HttpServletRequest;

/** 횟수 제한에 쓰는 방문자의 주소. 로컬 Cloudflare 터널 뒤에서는 Cloudflare가 알려 주는 주소를 쓴다. */
public final class ClientAddress {

    private ClientAddress() {
    }

    public static String of(HttpServletRequest request) {
        // 연결 자체의 주소. Spring의 전달 헤더 래퍼는 방문자가 지어낼 수 있는 X-Forwarded-For의 첫 항목을 알려 준다.
        // CF-Connecting-IP는 Cloudflare가 직접 넣는다.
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

    /** 방문자 한 명이 보통 IPv6 /64 전체를 갖고 그 안에서 주소를 바꿀 수 있으니, 이를 하나로 센다. */
    private static String network(String address) {
        if (address == null || !address.matches("[0-9a-fA-F:.]*:[0-9a-fA-F:.]*")) {
            return address;
        }
        try {
            // 콜론이 있는 주소는 이름으로 조회하지 않는다.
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
