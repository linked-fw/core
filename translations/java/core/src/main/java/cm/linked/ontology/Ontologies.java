package cm.linked.ontology;

import cm.linked.shape.Shape;
import java.lang.reflect.Field;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.ServiceLoader;
import java.util.Set;

/**
 * The ontologies of the application: every class on the class path with {@link LinkedOntology}, and those that are
 * registered by hand.
 */
public final class Ontologies {

    private static final Map<String, Ontology> REGISTERED = new LinkedHashMap<>();
    private static boolean discovered;

    private Ontologies() {}

    /**
     * Registers ontologies. One with the package and the name of an earlier one takes its place.
     *
     * @throws IllegalArgumentException when two of these have one name in one package; none is registered then
     */
    public static void register(Ontology... ontologies) {
        Set<String> names = new HashSet<>();
        for (Ontology ontology : ontologies) {
            if (!names.add(key(ontology))) {
                throw new IllegalArgumentException(
                        "The package " + ontology.packageName() + " registers two ontologies " + "with the name \""
                                + ontology.name() + "\". Give one of them another.");
            }
        }
        synchronized (REGISTERED) {
            discover();
            for (Ontology ontology : ontologies) {
                REGISTERED.put(key(ontology), ontology);
            }
        }
    }

    /** All ontologies, in the order they were registered: that of the library first. */
    public static List<Ontology> registered() {
        synchronized (REGISTERED) {
            discover();
            return List.copyOf(REGISTERED.values());
        }
    }

    /**
     * The prefixes that ontologies suggest, to choose from for {@link cm.linked.Prefix#load}. None is in use because it
     * is suggested, and two ontologies can suggest the same.
     */
    public static List<SuggestedPrefix> suggestedPrefixes() {
        return registered().stream()
                .flatMap(ontology -> ontology.suggestedPrefix().stream()
                        .map(prefix -> new SuggestedPrefix(
                                ontology.packageName(), ontology.name(), ontology.namespace(), prefix)))
                .toList();
    }

    private static String key(Ontology ontology) {
        return ontology.packageName() + "\0" + ontology.name();
    }

    private static void discover() {
        if (discovered) {
            return;
        }
        discovered = true;
        Ontology own = own();
        REGISTERED.put(key(own), own);
        ClassLoader library = Ontologies.class.getClassLoader();
        discover(library);
        ClassLoader application = Thread.currentThread().getContextClassLoader();
        if (application != null && application != library) {
            discover(application);
        }
    }

    private static void discover(ClassLoader loader) {
        for (OntologyProvider provider : ServiceLoader.load(OntologyProvider.class, loader)) {
            Ontology ontology = provider.ontology();
            REGISTERED.put(key(ontology), ontology);
        }
    }

    private static Ontology own() {
        Map<String, String> terms = new HashMap<>();
        for (Field term : LinkedCore.class.getFields()) {
            try {
                terms.put(term.getName(), (String) term.get(null));
            } catch (IllegalAccessException e) {
                throw new IllegalStateException(e);
            }
        }
        terms.remove("NAMESPACE");
        return Ontology.of(Shape.PACKAGE.name(), "core", LinkedCore.NAMESPACE, terms)
                .withSuggestedPrefix("core")
                .withData(Ontologies.class::getResourceAsStream, "core.ttl");
    }

    /**
     * A prefix that an ontology suggests.
     *
     * @param packageName the linked package of the ontology
     * @param name the name of the ontology in the package
     * @param namespace the namespace the prefix is for
     * @param prefix the prefix
     */
    public record SuggestedPrefix(String packageName, String name, String namespace, String prefix) {}
}
