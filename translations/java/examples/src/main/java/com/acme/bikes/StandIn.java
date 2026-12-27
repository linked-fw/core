package com.acme.bikes;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Stands in for a data server, so that the example runs without one. It keeps nothing: it knows the queries of the
 * example and has one answer for each.
 */
final class StandIn implements AutoCloseable {

    private final Map<String, String> answers = new HashMap<>();
    private final HttpServer server;

    /** Takes a line with a query and the line with its answer below it, and so on. */
    StandIn(List<String> lines) throws IOException {
        List<String> used = lines.stream()
                .filter(line -> !line.isBlank() && !line.startsWith("#"))
                .toList();
        for (int i = 0; i < used.size(); i += 2) {
            answers.put("{\"args\":[" + used.get(i) + "]}", used.get(i + 1));
        }
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.createContext("/call/@_linked/server/", this::answer);
        server.start();
    }

    String url() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    private void answer(HttpExchange exchange) throws IOException {
        try (exchange) {
            String asked = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            boolean ping = exchange.getRequestURI().getPath().endsWith("/ping");
            String known = ping ? "{\"ok\":true}" : answers.get(asked);
            byte[] answer = (known == null ? "{\"error\":\"The stand-in has no answer for this query.\"}" : known)
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(known == null ? 501 : 200, answer.length);
            exchange.getResponseBody().write(answer);
        }
    }

    @Override
    public void close() {
        server.stop(0);
    }
}
