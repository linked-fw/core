package cm.linked.ontology;

import cm.linked.query.Triple;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Writes triples as N-Triples: the same text for the same files. */
final class NTriples {

    private static final Pattern IRI = Pattern.compile("[^\\x00-\\x20<>\"{}|^`\\\\]+");
    private static final Pattern LANGUAGE = Pattern.compile("[A-Za-z]+(?:-[A-Za-z0-9]+)*");

    private final Set<String> lines = new LinkedHashSet<>();

    /** The names given to nodes without one, in this file. */
    private final Map<String, String> labels = new HashMap<>();

    private int count;

    private NTriples() {}

    /**
     * The triples of several files as one graph. A triple counts once, and a node without a name is another one in each
     * file.
     *
     * @throws IllegalArgumentException when a triple cannot be written
     */
    static String of(List<List<Triple>> files) {
        NTriples text = new NTriples();
        for (List<Triple> file : files) {
            text.labels.clear();
            file.forEach(text::add);
        }
        return String.join("", text.lines);
    }

    private void add(Triple triple) {
        if (triple.graph() != null) {
            throw new IllegalArgumentException("there is a triple in the graph " + triple.graph()
                    + ", and the graph of a package holds no other graphs");
        }
        lines.add(node(triple.subject().id()) + " " + iri(triple.predicate().id()) + " " + object(triple.object())
                + " .\n");
    }

    private String object(Triple.Term object) {
        if (object instanceof Triple.Node node) {
            return node(node.ref().id());
        }
        Triple.Literal literal = (Triple.Literal) object;
        String text = "\"" + escaped(literal.value()) + "\"";
        if (literal.language() != null) {
            if (!LANGUAGE.matcher(literal.language()).matches()) {
                throw new IllegalArgumentException("\"" + literal.language() + "\" is no language");
            }
            return text + "@" + literal.language().toLowerCase(Locale.ROOT);
        }
        String datatype = literal.datatype().id();
        return datatype.equals(Xsd.string) ? text : text + "^^" + iri(datatype);
    }

    private String node(String id) {
        return id.startsWith("_:") ? labels.computeIfAbsent(id, label -> "_:b" + count++) : iri(id);
    }

    private static String iri(String id) {
        if (!IRI.matcher(id).matches()) {
            throw new IllegalArgumentException("<" + id + "> is no IRI");
        }
        return "<" + id + ">";
    }

    private static String escaped(String text) {
        StringBuilder out = new StringBuilder();
        text.codePoints().forEach(c -> {
            switch (c) {
                case '\\' -> out.append("\\\\");
                case '"' -> out.append("\\\"");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                case '\b' -> out.append("\\b");
                case '\f' -> out.append("\\f");
                default -> {
                    if (c >= Character.MIN_SURROGATE && c <= Character.MAX_SURROGATE) {
                        throw new IllegalArgumentException("there is half a character in a text, \\u"
                                + Integer.toHexString(c) + ", which no file can hold");
                    } else if (c < ' ' || c == 0x7f || c == 0xfffe || c == 0xffff) {
                        out.append(String.format(Locale.ROOT, "\\u%04X", c));
                    } else {
                        out.appendCodePoint(c);
                    }
                }
            }
        });
        return out.toString();
    }
}
