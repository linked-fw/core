package cm.linked.ontology;

import cm.linked.shape.PackageInfo;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.regex.Pattern;

/** An ontology of a linked package: a vocabulary, with its terms and the files that describe it. */
public final class Ontology {

    private static final Pattern NAME = Pattern.compile("[a-z0-9]+(?:[-_][a-z0-9]+)*");
    private static final Pattern PREFIX = Pattern.compile("[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?");

    private final PackageInfo packageInfo;
    private final String name;
    private final String namespace;
    private final Map<String, String> terms;
    private final String suggestedPrefix;
    private final List<String> files;
    private final Function<String, InputStream> resources;

    private Ontology(
            PackageInfo packageInfo,
            String name,
            String namespace,
            Map<String, String> terms,
            String suggestedPrefix,
            List<String> files,
            Function<String, InputStream> resources) {
        this.packageInfo = Objects.requireNonNull(packageInfo, "The package must not be null.");
        this.name = name;
        this.namespace = namespace;
        this.terms = terms;
        this.suggestedPrefix = suggestedPrefix;
        this.files = files;
        this.resources = resources;
        if (name == null || !NAME.matcher(name).matches()) {
            throw new IllegalArgumentException(
                    "\"" + name + "\" cannot be the name of an ontology: it takes lower case "
                            + "letters and digits, in words joined by - or _, such as \"my-vocab\".");
        }
        if (namespace == null || namespace.isEmpty()) {
            throw new IllegalArgumentException("The ontology \"" + name + "\" needs a namespace.");
        }
        if (suggestedPrefix != null && !PREFIX.matcher(suggestedPrefix).matches()) {
            throw new IllegalArgumentException(
                    "\"" + suggestedPrefix + "\" of the ontology \"" + name + "\" cannot be a "
                            + "prefix: it takes ASCII letters, digits, _, - and dots, and starts with a letter.");
        }
    }

    /**
     * An ontology without data and without a suggested prefix.
     *
     * @param packageName the name of the linked package, such as {@code @acme/crm}
     * @param name the name of the ontology in the package
     * @param namespace the start of the IRIs of its terms
     * @param terms the IRIs of the terms by name
     */
    public static Ontology of(String packageName, String name, String namespace, Map<String, String> terms) {
        return of(new PackageInfo(packageName), name, namespace, terms);
    }

    /** As {@link #of(String, String, String, Map)}, for a package that can have a root of its own for its IRIs. */
    public static Ontology of(PackageInfo packageInfo, String name, String namespace, Map<String, String> terms) {
        return new Ontology(
                packageInfo,
                name,
                namespace,
                Collections.unmodifiableMap(new TreeMap<>(terms)),
                null,
                List.of(),
                file -> null);
    }

    /** The same with a prefix that applications may use for the namespace. */
    public Ontology withSuggestedPrefix(String prefix) {
        return new Ontology(packageInfo, name, namespace, terms, prefix, files, resources);
    }

    /**
     * The same with Turtle files, which are read when asked for.
     *
     * @param resources opens a file, or answers {@code null}: {@code Schema.class::getResourceAsStream}
     * @param files at least one name
     */
    public Ontology withData(Function<String, InputStream> resources, String... files) {
        if (files.length == 0) {
            throw new IllegalArgumentException("The data of the ontology \"" + name
                    + "\" needs a file; leave it out for " + "an ontology without data.");
        }
        return new Ontology(packageInfo, name, namespace, terms, suggestedPrefix, List.of(files), resources);
    }

    /** The name of the linked package that has the ontology. */
    public String packageName() {
        return packageInfo.name();
    }

    /** The linked package that has the ontology. */
    public PackageInfo packageInfo() {
        return packageInfo;
    }

    /** The name of the ontology in its package. */
    public String name() {
        return name;
    }

    /** The start of the IRIs of the terms. */
    public String namespace() {
        return namespace;
    }

    /** The IRIs of the terms, by name. */
    public Map<String, String> terms() {
        return terms;
    }

    /** The prefix that the ontology suggests for its namespace. */
    public Optional<String> suggestedPrefix() {
        return Optional.ofNullable(suggestedPrefix);
    }

    /** The Turtle files, or none for an ontology without data. */
    public List<String> files() {
        return files;
    }

    /**
     * Reads the Turtle files, each as one text.
     *
     * @throws UncheckedIOException naming the file that cannot be read
     */
    public List<String> load() {
        List<String> texts = new ArrayList<>();
        for (String file : files) {
            try (InputStream in = resources.apply(file)) {
                if (in == null) {
                    throw new IOException("there is no such resource");
                }
                texts.add(new String(in.readAllBytes(), StandardCharsets.UTF_8));
            } catch (IOException e) {
                throw new UncheckedIOException(
                        "Cannot read the data file " + file + " of the ontology \"" + name + "\" of " + packageName()
                                + ": " + e.getMessage(),
                        e);
            }
        }
        return texts;
    }

    @Override
    public String toString() {
        return packageName() + " " + name + " <" + namespace + ">";
    }
}
