package cm.linked.shape;

import cm.linked.Iri;
import cm.linked.ontology.Xsd;
import cm.linked.query.RdfList;
import cm.linked.shacl.NodeShape_;
import cm.linked.wire.Encoder;
import cm.linked.wire.Internals;
import cm.linked.wire.Json;
import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.Term;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Writes shapes as SHACL in Turtle. The text is the same for the same shapes in any order, so it can be kept in a
 * repository and compared.
 *
 * <pre>{@code
 * String turtle = new ShapeTurtle().prefix("schema", "https://schema.org/").write(Person_.SHAPE, Pet_.SHAPE);
 * }</pre>
 */
public final class ShapeTurtle {

    private static final String RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
    private static final String CORE = "https://linked.cm/ont/core/";
    private static final Map<String, String> FIXED = Map.of(
            "core",
            CORE,
            "rdf",
            RDF,
            "rdfs",
            "http://www.w3.org/2000/01/rdf-schema#",
            "sh",
            "http://www.w3.org/ns/shacl#",
            "xsd",
            Xsd.NAMESPACE);
    private static final Pattern PREFIX = Pattern.compile("[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?");
    private static final Pattern LOCAL_NAME = Pattern.compile("(?:[A-Za-z0-9_:](?:[A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?)?");
    private static final Set<String> NUMBERS = Set.of(Xsd.integer, Xsd.long_, Xsd.decimal, Xsd.float_, Xsd.double_);

    private final Map<String, String> namespaces;

    /** Writes full IRIs, but for the vocabularies that every shape uses. */
    public ShapeTurtle() {
        this(FIXED);
    }

    private ShapeTurtle(Map<String, String> namespaces) {
        this.namespaces = namespaces;
    }

    /**
     * Shortens the IRIs in a namespace.
     *
     * @throws IllegalArgumentException when the name is no prefix or is one of {@code core}, {@code rdf}, {@code rdfs},
     *     {@code sh} and {@code xsd}, or when the namespace is no absolute IRI
     */
    public ShapeTurtle prefix(String name, String namespace) {
        if (!PREFIX.matcher(name).matches()) {
            throw new IllegalArgumentException("\"" + name + "\" is no name for a prefix: use letters and digits.");
        }
        if (FIXED.containsKey(name) && !FIXED.get(name).equals(namespace)) {
            throw new IllegalArgumentException(
                    "The prefix \"" + name + "\" always stands for <" + FIXED.get(name) + ">. Use another name.");
        }
        return with(name, namespace);
    }

    /** Shortens the IRIs in a namespace to their last part, as in {@code :Person}. */
    public ShapeTurtle ownNamespace(String namespace) {
        return with("", namespace);
    }

    private ShapeTurtle with(String name, String namespace) {
        if (!Iri.isAbsolute(namespace)) {
            throw new IllegalArgumentException("The namespace \"" + namespace + "\" is not an absolute IRI.");
        }
        Map<String, String> more = new HashMap<>(namespaces);
        more.put(name, namespace);
        return new ShapeTurtle(more);
    }

    /** Writes shapes as they were declared. */
    public String write(ShapeSource... shapes) {
        return write(Arrays.asList(shapes));
    }

    /**
     * Writes shapes as they were declared.
     *
     * @throws UnsupportedOperationException when a shape has a path that SHACL has no form for
     */
    public String write(Collection<? extends ShapeSource> shapes) {
        Document document = new Document();
        for (ShapeDefinition shape : different(shapes)) {
            document.add(shape.id(), Internals.dataOf(NodeShape_.create(ShapeData.declared(shape))));
        }
        return document.toString();
    }

    /** Writes the shapes of a package on the class path, or nothing when it has none. */
    public Optional<String> writePackage(String name) {
        return writePackage(name, ShapeRegistry.global());
    }

    /** Writes the shapes that a registry has of a package, with their namespace as {@link #ownNamespace}. */
    public Optional<String> writePackage(String name, ShapeRegistry registry) {
        List<ShapeDefinition> shapes = registry.inPackage(name);
        return shapes.isEmpty()
                ? Optional.empty()
                : Optional.of(
                        ownNamespace(shapes.get(0).packageInfo().shapeIri("")).write(shapes));
    }

    /** Writes the constraints that follow from owned properties, or nothing when there are none. */
    public Optional<String> writeSingleOwnerConstraints(ShapeSource... shapes) {
        return writeSingleOwnerConstraints(Arrays.asList(shapes));
    }

    /**
     * Writes what {@link #write} leaves out: the constraints that follow from owned properties, which say that a node has
     * one owner. Nothing when there are none.
     */
    public Optional<String> writeSingleOwnerConstraints(Collection<? extends ShapeSource> shapes) {
        Document document = new Document();
        for (ShapeDefinition shape : different(shapes)) {
            document.addGenerated(shape.id(), Internals.dataOf(NodeShape_.create(ShapeData.complete(shape))));
        }
        return document.subjects.isEmpty() ? Optional.empty() : Optional.of(document.toString());
    }

    private static Collection<ShapeDefinition> different(Collection<? extends ShapeSource> shapes) {
        Map<String, ShapeDefinition> byIri = new TreeMap<>();
        for (ShapeSource source : shapes) {
            ShapeDefinition shape = ShapeDefinition.of(source);
            ShapeRegistry.checkSame(byIri.put(shape.id(), shape), shape);
        }
        return byIri.values();
    }

    /**
     * One predicate and object.
     *
     * @param predicate the IRI in full, to sort by
     * @param text both as they are written
     */
    private record Statement(String predicate, String text) implements Comparable<Statement> {

        private static final Comparator<Statement> ORDER = Comparator.comparing(
                        (Statement statement) -> !statement.predicate.isEmpty())
                .thenComparing(Statement::predicate)
                .thenComparing(Statement::text);

        @Override
        public int compareTo(Statement other) {
            return ORDER.compare(this, other);
        }
    }

    /** The statements about each node with an IRI. */
    private final class Document {

        private final Map<String, TreeSet<Statement>> subjects = new TreeMap<>();
        private final List<Map.Entry<String, String>> longestFirst;

        Document() {
            longestFirst = namespaces.entrySet().stream()
                    .sorted(Comparator.comparingInt((Map.Entry<String, String> one) ->
                                    -one.getValue().length())
                            .thenComparing(Map.Entry::getKey))
                    .toList();
        }

        void add(String iri, Data.Description node) {
            add(iri, node, NodeShape_.SHAPE.definition());
        }

        void addGenerated(String iri, Data.Description node) {
            ShapeDefinition shape = NodeShape_.SHAPE.definition();
            String label = "generatedShapes";
            if (node.properties().containsKey(label)) {
                TreeSet<Statement> about = subjects.computeIfAbsent(iri, key -> new TreeSet<>());
                about.addAll(statements(shape.property(label), node.properties().get(label), iri));
            }
        }

        private void add(String iri, Data.Description node, ShapeDefinition shape) {
            TreeSet<Statement> about = subjects.computeIfAbsent(iri, key -> new TreeSet<>());
            about.add(new Statement("", "a " + iri(shape.targetClass())));
            about.addAll(describe(node, shape, iri));
        }

        private List<Statement> describe(Data.Description node, ShapeDefinition shape, String iri) {
            List<Statement> statements = new ArrayList<>();
            node.properties()
                    .forEach((label, value) -> statements.addAll(statements(shape.property(label), value, iri)));
            return statements;
        }

        private List<Statement> statements(PropertyDefinition property, Data value, String iri) {
            String predicate = ((PathExpression.Step) property.path()).iri();
            List<Data> values = value instanceof Data.Items items && !property.list() ? items.items() : List.of(value);
            return values.stream()
                    .map(one -> new Statement(predicate, iri(predicate) + " " + object(property, one, iri)))
                    .toList();
        }

        private String object(PropertyDefinition property, Data value, String subject) {
            if (value instanceof Data.Items members) {
                return cells(property, members.items(), subject + "." + property.label() + ".");
            } else if (value instanceof Data.Description node) {
                ShapeDefinition shape = node.shape() == null ? property.valueShape() : node.shape();
                if (node.id() == null) {
                    return blank(node, shape);
                }
                add(node.id(), node, shape);
                return iri(node.id());
            }
            Term term = ((Data.Single) value).term();
            return term instanceof Term.Node node
                    ? iri(node.id())
                    : literal(((Term.Value) term).value(), property.datatype());
        }

        /** Writes the cells of a list under the given IRI, and gives the first. */
        private String cells(PropertyDefinition property, List<Data> members, String base) {
            for (int i = 0; i < members.size(); i++) {
                String rest = i + 1 < members.size() ? base + (i + 1) : RdfList.NIL.id();
                TreeSet<Statement> cell = subjects.computeIfAbsent(base + i, key -> new TreeSet<>());
                cell.add(new Statement("", "a " + iri(RDF + "List")));
                cell.add(new Statement(
                        RDF + "first", iri(RDF + "first") + " " + object(property, members.get(i), base + i)));
                cell.add(new Statement(RDF + "rest", iri(RDF + "rest") + " " + iri(rest)));
            }
            return iri(members.isEmpty() ? RdfList.NIL.id() : base + 0);
        }

        private String blank(Data.Description node, ShapeDefinition shape) {
            if ((RDF + "List").equals(shape.targetClass())) {
                List<String> members = new ArrayList<>();
                Data cell = node;
                while (cell instanceof Data.Description one) {
                    members.add(object(shape.property("first"), one.properties().get("first"), null));
                    cell = one.properties().get("rest");
                }
                return "( " + String.join(" ", members) + " )";
            }
            return describe(node, shape, null).stream()
                    .sorted()
                    .distinct()
                    .map(Statement::text)
                    .collect(Collectors.joining(" ; ", "[ ", " ]"));
        }

        /** The datatype of a number is that of the property it is a value of, if it has one. */
        private String literal(Object value, String datatype) {
            if (value instanceof Number) {
                double number = Json.toDouble((Number) value);
                String own = NUMBERS.contains(datatype == null ? "" : datatype)
                        ? datatype
                        : number == Math.rint(number) ? Xsd.integer : Xsd.double_;
                return "\"" + Json.write(value) + "\"^^" + iri(own);
            } else if (value instanceof Boolean) {
                return "\"" + value + "\"^^" + iri(Xsd.boolean_);
            } else if (value instanceof Instant instant) {
                return "\"" + Encoder.date(instant) + "\"^^" + iri(Xsd.dateTime);
            }
            return "\"" + escaped((String) value) + "\"";
        }

        private String iri(String iri) {
            for (Map.Entry<String, String> prefix : longestFirst) {
                if (iri.startsWith(prefix.getValue())) {
                    String rest = iri.substring(prefix.getValue().length());
                    if (LOCAL_NAME.matcher(rest).matches()) {
                        return prefix.getKey() + ":" + rest;
                    }
                }
            }
            if (!Iri.isSafe(iri)) {
                throw new IllegalArgumentException("Turtle cannot hold the IRI <" + iri + ">: write other characters "
                        + "than letters and digits as %20 and so on.");
            }
            return "<" + iri + ">";
        }

        @Override
        public String toString() {
            StringBuilder out = new StringBuilder();
            new TreeMap<>(namespaces).forEach((name, namespace) -> out.append("@prefix ")
                    .append(name)
                    .append(": <")
                    .append(namespace)
                    .append("> .\n"));
            subjects.forEach((subject, statements) -> out.append('\n')
                    .append(iri(subject))
                    .append("\n  ")
                    .append(statements.stream().map(Statement::text).collect(Collectors.joining(" ;\n  ")))
                    .append(" .\n"));
            return out.toString();
        }
    }

    private static String escaped(String text) {
        StringBuilder out = new StringBuilder();
        for (char c : text.toCharArray()) {
            switch (c) {
                case '\\' -> out.append("\\\\");
                case '"' -> out.append("\\\"");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                case '\b' -> out.append("\\b");
                case '\f' -> out.append("\\f");
                default -> out.append(c);
            }
        }
        return out.toString();
    }
}
