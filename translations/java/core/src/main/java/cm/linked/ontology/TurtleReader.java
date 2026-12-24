package cm.linked.ontology;

import cm.linked.query.Triple;
import java.util.List;

/**
 * Reads the data files of ontologies for {@link OntologyGraphSync}. The artifact {@code linked-turtle} has one, which is
 * found by itself when it is on the class path. An application that has a library for RDF already can give its own.
 */
@FunctionalInterface
public interface TurtleReader {

    /**
     * Reads one file. The order of the triples is that of the text, as far as the reader can tell; a node without a name
     * has an id that starts with {@code _:}, and means the same node only within the file.
     *
     * @throws IllegalArgumentException when this is no Turtle. Nothing may be left out silently
     */
    List<Triple> read(String turtle);
}
