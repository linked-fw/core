package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;

/** The contract is the one this library was made for. */
class ContractTest {

    private static final JsonNode LOCK = Contract.read(Contract.LIBRARY.resolve("contract.lock.json"));

    @Test
    void isThePinnedVersion() {
        JsonNode version = Contract.read("version.json");
        assertEquals(LOCK.get("contractVersion"), version.get("contractVersion"));
        assertEquals(LOCK.get("digest"), version.get("digest"));
        assertEquals(cm.linked.Contract.WIRE_VERSION, version.get("wireVersion").textValue());
    }

    @Test
    void hasThePinnedContent() throws IOException {
        assertEquals(LOCK.get("digest").textValue(), digest());
    }

    /** Every case belongs to a feature, and is read by the corpus test. */
    @Test
    void hasTheCasesOfItsFeatures() {
        List<String> listed = StreamSupport.stream(
                        Contract.read("features.json").get("features").spliterator(), false)
                .filter(feature -> feature.get("layer").textValue().equals("dsl"))
                .flatMap(feature -> StreamSupport.stream(feature.get("cases").spliterator(), false))
                .map(JsonNode::textValue)
                .sorted()
                .toList();
        assertEquals(
                listed,
                Contract.cases().stream().map(Contract.Case::id).sorted().toList());
    }

    /** The algorithm of the contract's README. */
    private static String digest() throws IOException {
        StringBuilder text = new StringBuilder();
        for (String path : paths()) {
            text.append(path)
                    .append('\n')
                    .append(sha256(Files.readAllBytes(Contract.FOLDER.resolve(path))))
                    .append('\n');
        }
        return sha256(text.toString().getBytes(StandardCharsets.UTF_8));
    }

    private static List<String> paths() throws IOException {
        try (Stream<Path> files = Files.walk(Contract.FOLDER)) {
            return files.filter(Files::isRegularFile)
                    .map(file -> Contract.FOLDER.relativize(file).toString().replace('\\', '/'))
                    .filter(path -> !path.equals("version.json") && !path.endsWith(".md"))
                    .filter(path -> Stream.of(path.split("/")).noneMatch(part -> part.startsWith(".")))
                    .sorted((a, b) -> Arrays.compareUnsigned(
                            a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8)))
                    .toList();
        }
    }

    private static String sha256(byte[] content) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(content));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
