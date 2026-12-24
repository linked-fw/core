package cm.linked.conformance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Assumptions;

/** The files of the wire contract. Only assertions read them. */
final class Contract {

    private static final ObjectMapper JSON = new ObjectMapper();

    /** The folder of this library, whether Maven or an IDE runs the tests. */
    static final Path LIBRARY = library();

    /** The folder of the contract: {@code LINKED_CONTRACT_DIR}, or the one next to the library. */
    static final Path FOLDER = System.getenv("LINKED_CONTRACT_DIR") == null
            ? LIBRARY.resolveSibling("contract")
            : Path.of(System.getenv("LINKED_CONTRACT_DIR"));

    private Contract() {}

    static JsonNode read(String file) {
        return read(FOLDER.resolve(file));
    }

    static JsonNode read(Path file) {
        try {
            return JSON.readTree(file.toFile());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Every case of the query DSL, in the order of the files. */
    static List<Case> cases() {
        try (Stream<Path> files = Files.list(FOLDER.resolve("cases/dsl"))) {
            return files.sorted()
                    .flatMap(file -> {
                        JsonNode feature = read(file);
                        return Stream.iterate(0, i -> i < feature.get("cases").size(), i -> i + 1)
                                .map(i -> feature.get("cases").get(i))
                                .map(node -> new Case(
                                        node.get("id").textValue(),
                                        node.get("title").textValue(),
                                        node.path("wire").textValue()));
                    })
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Every case about shapes, as it is in the files. */
    static List<JsonNode> shapeCases() {
        return raw(FOLDER, "shapes");
    }

    /**
     * The cases of an area that the pinned contract does not have yet, from the copy that {@code
     * LINKED_CONTRACT_NEXT_DIR} names. Without that variable the tests of these areas do not run.
     */
    static List<JsonNode> nextCases(String area) {
        return raw(nextFolder(), area);
    }

    /** A file of the contract that the pinned one does not have yet. */
    static JsonNode next(String file) {
        return read(nextFolder().resolve(file));
    }

    private static Path nextFolder() {
        String folder = System.getenv("LINKED_CONTRACT_NEXT_DIR");
        Assumptions.assumeTrue(folder != null, "LINKED_CONTRACT_NEXT_DIR is not set");
        return Path.of(folder);
    }

    static JsonNode parse(String json) {
        try {
            return JSON.readTree(json);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Maps, lists and texts as JSON. */
    static JsonNode tree(Object value) {
        return JSON.valueToTree(value);
    }

    private static List<JsonNode> raw(Path contract, String area) {
        try (Stream<Path> files = Files.list(contract.resolve("cases").resolve(area))) {
            return files.sorted()
                    .flatMap(
                            file -> StreamSupport.stream(read(file).get("cases").spliterator(), false))
                    .toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /**
     * One case.
     *
     * @param id the feature and the name of the case
     * @param title what it shows
     * @param wire the JSON, or {@code null} when the query must be refused
     */
    record Case(String id, String title, String wire) {

        String feature() {
            return id.substring(0, id.indexOf('/'));
        }
    }

    private static Path library() {
        Path folder = Path.of("").toAbsolutePath();
        while (!Files.exists(folder.resolve("contract.lock.json"))) {
            folder = folder.getParent();
        }
        return folder;
    }
}
