package cm.linked.ontology;

/**
 * Announces an ontology to {@link Ontologies}. The annotation processor generates one for each class with {@link
 * LinkedOntology} and lists it in {@code META-INF/services}.
 */
public interface OntologyProvider {

    /** The ontology. */
    Ontology ontology();
}
