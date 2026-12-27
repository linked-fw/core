package cm.linked.processor;

import java.io.IOException;
import java.io.StringWriter;
import java.io.UncheckedIOException;
import java.io.Writer;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import javax.tools.DiagnosticCollector;
import javax.tools.FileObject;
import javax.tools.ForwardingJavaFileManager;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileManager;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;

/** Compiles source text in memory, with the annotation processor. */
public final class Compiler {

    private Compiler() {}

    /**
     * What came out.
     *
     * @param problems the errors and warnings, in the order they were found
     * @param generated the generated files, by class name or path
     */
    public record Result(List<Problem> problems, Map<String, String> generated) {

        public List<Problem> errors() {
            return problems.stream().filter(Problem::error).toList();
        }
    }

    /**
     * An error or a warning.
     *
     * @param error whether it is an error
     * @param line the line of the source, from 1
     * @param message what the compiler says, without package names
     */
    public record Problem(boolean error, long line, String message) {}

    /** Compiles files, given as class names and their source. */
    public static Result compile(Map<String, String> sources) {
        return compile(sources, List.of("-Xlint:all,-processing,-classfile"));
    }

    /** Compiles files with options of the compiler. */
    public static Result compile(Map<String, String> sources, List<String> options) {
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        DiagnosticCollector<JavaFileObject> found = new DiagnosticCollector<>();
        List<String> all = new ArrayList<>(options);
        all.addAll(List.of("-Xmaxerrs", "1000"));
        try (StandardJavaFileManager standard = compiler.getStandardFileManager(found, Locale.ENGLISH, null);
                Memory files = new Memory(standard)) {
            List<Source> units = sources.entrySet().stream()
                    .map(file -> new Source(file.getKey(), file.getValue()))
                    .toList();
            JavaCompiler.CompilationTask task = compiler.getTask(null, files, found, all, null, units);
            task.setProcessors(List.of(new ShapeProcessor()));
            task.setLocale(Locale.ENGLISH);
            task.call();
            List<Problem> problems = found.getDiagnostics().stream()
                    .map(one -> new Problem(
                            one.getKind() == javax.tools.Diagnostic.Kind.ERROR,
                            one.getLineNumber(),
                            one.getMessage(Locale.ENGLISH).replaceAll("\\b(java|cm)\\.[a-z.]+\\.(?=[A-Z])", "")))
                    .toList();
            return new Result(problems, files.texts());
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static final class Source extends SimpleJavaFileObject {

        private final String text;

        private Source(String className, String text) {
            super(URI.create("string:///" + className.replace('.', '/') + ".java"), Kind.SOURCE);
            this.text = text;
        }

        @Override
        public CharSequence getCharContent(boolean ignoreEncodingErrors) {
            return text;
        }
    }

    /** Keeps what is written, and forgets the classes. */
    private static final class Memory extends ForwardingJavaFileManager<JavaFileManager> {

        private final Map<String, StringWriter> written = new TreeMap<>();

        private Memory(JavaFileManager files) {
            super(files);
        }

        private Map<String, String> texts() {
            Map<String, String> texts = new TreeMap<>();
            written.forEach((name, text) -> texts.put(name, text.toString()));
            return texts;
        }

        @Override
        public JavaFileObject getJavaFileForOutput(
                Location location, String className, JavaFileObject.Kind kind, FileObject sibling) {
            if (kind == JavaFileObject.Kind.CLASS) {
                return new SimpleJavaFileObject(URI.create("memory:///" + className), kind) {
                    @Override
                    public java.io.OutputStream openOutputStream() {
                        return java.io.OutputStream.nullOutputStream();
                    }
                };
            }
            return output(className, className.replace('.', '/') + ".java", kind);
        }

        @Override
        public FileObject getFileForOutput(
                Location location, String packageName, String relativeName, FileObject sibling) {
            return output(relativeName, relativeName, JavaFileObject.Kind.OTHER);
        }

        @Override
        public FileObject getFileForInput(Location location, String packageName, String relativeName)
                throws IOException {
            throw new java.nio.file.NoSuchFileException(relativeName);
        }

        private SimpleJavaFileObject output(String name, String path, JavaFileObject.Kind kind) {
            StringWriter text = new StringWriter();
            return new SimpleJavaFileObject(URI.create("memory:///" + path), kind) {
                @Override
                public Writer openWriter() {
                    written.put(name, text);
                    return text;
                }

                @Override
                public CharSequence getCharContent(boolean ignoreEncodingErrors) {
                    return text.toString();
                }
            };
        }
    }
}
