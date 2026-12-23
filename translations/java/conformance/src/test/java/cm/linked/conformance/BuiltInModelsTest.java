package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;

import cm.linked.processor.Compiler;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/**
 * The query models of the shapes that come with the library are generated, like any other, but kept as source: the
 * processor needs the library first. This test writes them again when {@code LINKED_UPDATE_MODELS} is set, and otherwise
 * fails when they are out of date.
 */
class BuiltInModelsTest {

    private static final Path JAVA = Contract.LIBRARY.resolve("core/src/main/java");
    private static final Path SERVICES =
            Contract.LIBRARY.resolve("core/src/main/resources/META-INF/services/cm.linked.shape.ShapeProvider");

    @Test
    void areUpToDate() throws IOException {
        Map<String, String> sources = new TreeMap<>();
        for (String folder : List.of("cm/linked/shape", "cm/linked/graph")) {
            try (Stream<Path> files = Files.list(JAVA.resolve(folder))) {
                for (Path file : files.sorted().toList()) {
                    String name = className(file);
                    boolean hasModel = Files.exists(JAVA.resolve(name.replace('.', '/') + "_.java"));
                    if (hasModel || name.endsWith("package-info")) {
                        sources.put(name, Files.readString(file));
                    }
                }
            }
        }
        Compiler.Result result = Compiler.compile(sources);
        assertEquals(List.of(), result.problems());

        for (Map.Entry<String, String> generated : result.generated().entrySet()) {
            Path file = generated.getKey().startsWith("META-INF")
                    ? SERVICES
                    : JAVA.resolve(generated.getKey().replace('.', '/') + ".java");
            if (System.getenv("LINKED_UPDATE_MODELS") != null) {
                Files.writeString(file, generated.getValue());
            }
            assertEquals(generated.getValue(), Files.readString(file), file::toString);
        }
        assertEquals(8, result.generated().size(), "Seven models, and the list of them");
    }

    private static String className(Path file) {
        String path = JAVA.relativize(file).toString().replace('\\', '/');
        return path.substring(0, path.length() - ".java".length()).replace('/', '.');
    }
}
