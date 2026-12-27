package cm.linked.turtle;

import cm.linked.Ref;
import cm.linked.ontology.TurtleReader;
import cm.linked.query.Triple;
import java.io.IOException;
import java.io.StringReader;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import org.eclipse.rdf4j.model.BNode;
import org.eclipse.rdf4j.model.IRI;
import org.eclipse.rdf4j.model.Literal;
import org.eclipse.rdf4j.model.Statement;
import org.eclipse.rdf4j.model.Value;
import org.eclipse.rdf4j.rio.RDFParseException;
import org.eclipse.rdf4j.rio.RDFParser;
import org.eclipse.rdf4j.rio.helpers.AbstractRDFHandler;
import org.eclipse.rdf4j.rio.turtle.TurtleParser;

/** Reads Turtle with the parser of Eclipse RDF4J. The sync of ontologies finds it by itself. */
public final class Rdf4jTurtleReader implements TurtleReader {

    /** A reader, which can be used from several threads. */
    public Rdf4jTurtleReader() {}

    @Override
    public List<Triple> read(String turtle) {
        List<Triple> triples = new ArrayList<>();
        RDFParser parser = new TurtleParser();
        parser.setRDFHandler(new AbstractRDFHandler() {
            @Override
            public void handleStatement(Statement statement) {
                triples.add(new Triple(
                        ref(statement.getSubject()),
                        ref(statement.getPredicate()),
                        object(statement.getObject()),
                        statement.getContext() == null ? null : ref(statement.getContext())));
            }
        });
        try {
            parser.parse(new StringReader(turtle));
        } catch (RDFParseException e) {
            throw new IllegalArgumentException(e.getMessage(), e);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        } catch (StackOverflowError e) {
            throw new IllegalArgumentException("nodes without a name are nested too deep", e);
        }
        return triples;
    }

    private static Triple.Term object(Value value) {
        if (value instanceof Literal literal) {
            return new Triple.Literal(
                    literal.getLabel(),
                    ref(literal.getDatatype()),
                    literal.getLanguage().orElse(null));
        }
        return new Triple.Node(ref(value));
    }

    private static Ref ref(Value node) {
        if (node instanceof IRI) {
            return Ref.of(node.stringValue());
        } else if (node instanceof BNode blank) {
            return Ref.of("_:" + blank.getID());
        }
        throw new IllegalArgumentException("a triple about a triple cannot be stored: " + node);
    }
}
