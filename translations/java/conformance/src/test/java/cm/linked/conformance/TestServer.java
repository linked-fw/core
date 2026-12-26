package cm.linked.conformance;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Function;

/**
 * An HTTP server on this computer that keeps every request as it came over the line, and answers what a test says. It
 * writes the answers itself, and closes the line unless the answer has {@code connection: keep-alive}, so that a test can also cut the line or answer with anything.
 */
public final class TestServer implements AutoCloseable {

    /**
     * A request.
     *
     * @param method such as {@code POST}
     * @param path the path with its query
     * @param headers by name, in small letters
     */
    public record Request(String method, String path, Map<String, String> headers, String body) {}

    /**
     * An answer; a {@code null} for a whole answer cuts the line.
     *
     * @param stuck whether the line stays open after the body
     * @param cut whether the line is cut before all of the body has been sent
     */
    public record Answer(int status, Map<String, String> headers, String body, boolean stuck, boolean cut) {

        public Answer(int status, Map<String, String> headers, String body) {
            this(status, headers, body, false, false);
        }
    }

    public final List<Request> requests = new CopyOnWriteArrayList<>();

    private final ServerSocket socket;
    private final Function<Request, Answer> answers;

    public TestServer(Function<Request, Answer> answers) {
        this.answers = answers;
        try {
            socket = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        Thread thread = new Thread(this::accept, "test-server");
        thread.setDaemon(true);
        thread.start();
    }

    /** Answers every request with this JSON. */
    public static TestServer answering(int status, String body) {
        return new TestServer(request -> new Answer(status, Map.of(), body));
    }

    public String url() {
        return "http://127.0.0.1:" + socket.getLocalPort();
    }

    @Override
    public void close() {
        try {
            socket.close();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** An address where nothing listens. */
    public static String closedUrl() {
        try (TestServer server = answering(200, "")) {
            return server.url();
        }
    }

    /** Puts the data of the test server of the contract back. */
    static void reset(String url, String token) throws IOException {
        HttpURLConnection connection =
                (HttpURLConnection) URI.create(url + "/reset").toURL().openConnection();
        connection.setRequestMethod("POST");
        connection.setRequestProperty("Authorization", "Bearer " + token);
        if (connection.getResponseCode() >= 300) {
            throw new IOException("The server did not reset: " + connection.getResponseCode());
        }
    }

    private void accept() {
        while (!socket.isClosed()) {
            try {
                Socket line = socket.accept();
                Thread thread = new Thread(() -> serve(line), "test-server-line");
                thread.setDaemon(true);
                thread.start();
            } catch (IOException closed) {
                return;
            }
        }
    }

    private void serve(Socket line) {
        try (line) {
            boolean another = true;
            while (another) {
                another = serveOne(line);
            }
        } catch (IOException | InterruptedException gone) {
            // The client closed the line, which some tests are about.
        }
    }

    /** Answers one request, and says whether the line stays open for another. */
    private boolean serveOne(Socket line) throws IOException, InterruptedException {
        Request request = read(line.getInputStream());
        requests.add(request);
        Answer answer = answers.apply(request);
        if (answer == null) {
            return false;
        }
        if (answer.status() == 0) {
            line.getOutputStream().write(answer.body().getBytes(StandardCharsets.ISO_8859_1));
            return false;
        }
        byte[] body = answer.body().getBytes(StandardCharsets.UTF_8);
        StringBuilder head = new StringBuilder("HTTP/1.1 " + answer.status() + " \r\n");
        Map<String, String> headers = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        headers.put("content-type", "application/json");
        headers.put("content-length", String.valueOf(body.length + (answer.cut() ? 10 : 0)));
        headers.put("connection", "close");
        headers.putAll(answer.headers());
        headers.forEach(
                (name, value) -> head.append(name).append(": ").append(value).append("\r\n"));
        line.getOutputStream().write(head.append("\r\n").toString().getBytes(StandardCharsets.ISO_8859_1));
        line.getOutputStream().write(body);
        line.getOutputStream().flush();
        while (answer.stuck() && !socket.isClosed()) {
            Thread.sleep(20);
        }
        return headers.get("connection").equals("keep-alive");
    }

    private static Request read(InputStream in) throws IOException {
        String[] first = line(in).split(" ");
        Map<String, String> headers = new TreeMap<>();
        for (String header = line(in); !header.isEmpty(); header = line(in)) {
            int colon = header.indexOf(':');
            String name = header.substring(0, colon).toLowerCase(java.util.Locale.ROOT);
            headers.merge(name, header.substring(colon + 1).strip(), (one, two) -> one + "\n" + two);
        }
        byte[] body = in.readNBytes(Integer.parseInt(headers.getOrDefault("content-length", "0")));
        return new Request(
                first[0], first[1], Collections.unmodifiableMap(headers), new String(body, StandardCharsets.UTF_8));
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder text = new StringBuilder();
        for (int next = in.read(); next != '\n'; next = in.read()) {
            if (next < 0) {
                throw new IOException("The line was closed.");
            }
            text.append((char) next);
        }
        return text.toString().stripTrailing();
    }
}
