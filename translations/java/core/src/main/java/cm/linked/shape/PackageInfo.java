package cm.linked.shape;

import java.util.Locale;
import java.util.Objects;

/**
 * A linked package: its name and the root of its IRIs.
 *
 * @param name the name, such as {@code @acme/crm}
 * @param baseUri the root, {@value #DEFAULT_BASE_URI} unless the package has its own
 */
public record PackageInfo(String name, String baseUri) {

    /** The root of the IRIs of packages that declare none. */
    public static final String DEFAULT_BASE_URI = "https://linked.cm/";

    /** Checks that neither is missing. */
    public PackageInfo {
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(baseUri, "baseUri");
    }

    /** A package under the default root. */
    public PackageInfo(String name) {
        this(name, DEFAULT_BASE_URI);
    }

    /** The part of the IRIs that stands for the name: without its scope, in lower case, with single hyphens. */
    public String slug() {
        return name.replaceFirst("^@[^/]*/", "")
                .replaceAll("[^A-Za-z0-9]+", "-")
                .replaceAll("^-|-$", "")
                .toLowerCase(Locale.ROOT);
    }

    /** The IRI of the package. */
    public String iri() {
        return baseUri + "pkg/" + slug();
    }

    /** The name of the graph that holds the ontology of the package. */
    public String ontologyGraph() {
        return iri() + "/graph/ontology";
    }

    /** The name of the graph that holds the shapes of the package. */
    public String shapesGraph() {
        return iri() + "/graph/shapes";
    }

    /** The IRI of a shape of the package. */
    public String shapeIri(String shapeName) {
        return baseUri + "shape/" + slug() + "/" + shapeName;
    }
}
