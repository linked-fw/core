package cm.linked.processor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.File;
import java.io.IOException;
import java.lang.reflect.InvocationTargetException;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import javax.tools.ToolProvider;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** Builds into a folder, as a project does, and runs what came out in a class loader of its own. */
class BuildTest {

    private static final String SERVICES = "META-INF/services/cm.linked.shape.ShapeProvider";

    private static final String WARD =
            """
            package acme.wards;
            import cm.linked.shape.*;
            @LinkedShape public interface Ward extends Shape {
                @LiteralProperty(path = "https://acme.example/code") String code();
            }
            """;

    private static final String PATIENT =
            """
            package acme.wards;
            import cm.linked.shape.*;
            @LinkedShape public interface Patient extends Shape {
                @ObjectProperty(path = "https://acme.example/ward") Ward ward();
            }
            """;

    private static final String NURSE = WARD.replace("Ward", "Nurse");

    private static final String APP =
            """
            package acme.wards;
            import cm.linked.query.Query;
            import cm.linked.shape.*;
            import cm.linked.storage.Dataset;
            import java.util.List;
            public class App {
                private static final Dataset EMPTY = new Dataset() {
                    @Override public Object readQuery(Query<?> query) { return List.of(); }
                    @Override public Object createQuery(Query<?> query) { return null; }
                    @Override public Object updateQuery(Query<?> query) { return null; }
                    @Override public Object deleteQuery(Query<?> query) { return null; }
                };
                public static String patients() { return Patient_.select(p -> p.ward().code).toJson(); }
                public static String wards() { return Ward_.select(w -> w.code).toJson(); }
                public static int sync() { return ShapeSync.to(EMPTY).all().size(); }
                public static void syncOne() { ShapeSync.to(EMPTY).one(Ward_.SHAPE); }
                public static String registered() {
                    ShapeRegistry.global().register(Ward_.SHAPE);
                    return wards();
                }
            }
            """;

    @TempDir
    private Path folder;

    private Path classes() {
        return folder.resolve("classes");
    }

    private void build(String... sources) throws IOException {
        Files.createDirectories(classes());
        List<String> arguments = new ArrayList<>(List.of(
                "-d",
                classes().toString(),
                "-cp",
                classes() + File.pathSeparator + System.getProperty("java.class.path"),
                "-processor",
                "cm.linked.processor.ShapeProcessor"));
        for (String source : sources) {
            String name = source.replaceFirst("(?s).*public (interface|class) (\\w+).*", "$2");
            Path file = Files.writeString(folder.resolve(name + ".java"), source);
            arguments.add(file.toString());
        }
        Path pack = Files.writeString(
                folder.resolve("package-info.java"),
                "@cm.linked.shape.LinkedPackage(name = \"@acme/wards\") package acme.wards;");
        arguments.add(pack.toString());
        java.io.ByteArrayOutputStream said = new java.io.ByteArrayOutputStream();
        int code = ToolProvider.getSystemJavaCompiler().run(null, said, said, arguments.toArray(String[]::new));
        assertEquals(0, code, said::toString);
    }

    private List<String> providers() throws IOException {
        return Files.readAllLines(classes().resolve(SERVICES));
    }

    private Object run(String method) throws Exception {
        List<URL> path = new ArrayList<>();
        path.add(classes().toUri().toURL());
        for (String entry : System.getProperty("java.class.path").split(File.pathSeparator)) {
            path.add(Path.of(entry).toUri().toURL());
        }
        ClassLoader before = Thread.currentThread().getContextClassLoader();
        try (URLClassLoader loader =
                new URLClassLoader(path.toArray(URL[]::new), ClassLoader.getPlatformClassLoader())) {
            Thread.currentThread().setContextClassLoader(loader);
            return loader.loadClass("acme.wards.App").getMethod(method).invoke(null);
        } finally {
            Thread.currentThread().setContextClassLoader(before);
        }
    }

    private String refusal(String method) {
        return assertThrows(InvocationTargetException.class, () -> run(method))
                .getCause()
                .getMessage();
    }

    @Test
    void keepsTheOtherShapesWhenOneIsCompiledAgain() throws Exception {
        build(WARD, PATIENT, APP);
        assertEquals(List.of("acme.wards.Patient_$Provider", "acme.wards.Ward_$Provider"), providers());
        build(WARD);
        assertEquals(List.of("acme.wards.Patient_$Provider", "acme.wards.Ward_$Provider"), providers());
        assertTrue(run("patients").toString().contains("ward.code"));
    }

    /** The model of the last build is still there, with its provider. */
    @Test
    void forgetsAnInterfaceThatIsNoShapeAnyMore() throws Exception {
        build(WARD, NURSE);
        build(WARD.replace("@LinkedShape", "").replaceAll("@\\w+Property\\(.*?\\)", ""));
        assertEquals(List.of("acme.wards.Nurse_$Provider"), providers());
        build(NURSE.replace("@LinkedShape", "@LinkedShape(discovered = false)"));
        assertEquals(List.of(), providers());
    }

    /** Without it the core would not know the shape: other names in a query, and a sync that leaves it out. */
    @Test
    void missesAShapeThatWasNotFound() throws Exception {
        build(WARD, PATIENT, APP);
        Files.writeString(classes().resolve(SERVICES), "acme.wards.Patient_$Provider\n");
        for (String use : List.of("wards", "sync", "syncOne")) {
            String message = refusal(use);
            assertTrue(message.contains("https://linked.cm/shape/wards/Ward"), message);
            for (String fix : List.of(SERVICES, "ServicesResourceTransformer", "provides", "register(Ward_.SHAPE)")) {
                assertTrue(message.contains(fix), message);
            }
        }
        assertTrue(run("registered").toString().contains("\"code\""));
    }

    /** A sync that saw a part of the shapes could delete the others. */
    @Test
    void stopsWhenAShapeCannotBeLoaded() throws Exception {
        build(WARD, PATIENT, APP);
        try (Stream<Path> files = Files.walk(classes())) {
            for (Path file : files.filter(f -> f.getFileName().toString().startsWith("Ward_"))
                    .toList()) {
                Files.delete(file);
            }
        }
        InvocationTargetException failure = assertThrows(InvocationTargetException.class, () -> run("sync"));
        assertFalse(failure.getCause() instanceof RuntimeException, () -> "" + failure.getCause());
    }
}
