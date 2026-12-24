package cm.linked.processor;

import cm.linked.processor.ValueType.Kind;
import cm.linked.processor.ValueType.Many;
import cm.linked.shape.PackageInfo;
import java.util.Collection;
import java.util.Set;
import java.util.TreeSet;
import javax.lang.model.element.Modifier;

/** Writes the query model of a shape. */
final class ModelWriter {

    /** Methods without parameters that the base classes of paths have, and every object. */
    private static final Set<String> PATH_METHODS = Set.of(
            "isNotNull",
            "isNull",
            "str",
            "isIri",
            "isBlank",
            "countDistinct",
            "rdfType",
            "selectAll",
            "size",
            "toString",
            "hashCode",
            "getClass",
            "notify",
            "notifyAll",
            "wait",
            "clone",
            "finalize");

    private static final Set<String> DATA_METHODS =
            Set.of("withId", "set", "unset", "add", "remove", "self", "equals", "wait");

    private final ShapeModel shape;
    private final Collection<PropertyModel> properties;
    private final Set<String> imports = new TreeSet<>();
    private final StringBuilder out = new StringBuilder();
    private int depth;

    ModelWriter(ShapeModel shape) {
        this.shape = shape;
        this.properties = shape.allProperties().values();
    }

    String write() {
        boolean root = shape.parent() == null;
        String visibility = shape.type().getModifiers().contains(Modifier.PUBLIC) ? "public " : "";
        doc("Queries on nodes with the shape {@link " + shape.type().getQualifiedName() + "}.");
        open(visibility + "final class " + shape.modelName());
        line("");
        definition();
        line("");
        line("private " + shape.modelName() + "() {}");
        if (root) {
            rootOperations();
        } else {
            readOperations();
            if (shape.isGraphRecord()) {
                graphOperations();
            } else {
                writeOperations();
            }
        }
        node();
        nodeSet();
        data();
        provider();
        close();
        return header() + out;
    }

    private String header() {
        String qualified = shape.qualifiedModelName();
        int dot = qualified.lastIndexOf('.');
        StringBuilder header = new StringBuilder("// Generated from ")
                .append(shape.type().getQualifiedName())
                .append(" by linked-processor. Do not edit.\n");
        if (dot >= 0) {
            header.append("package ").append(qualified, 0, dot).append(";\n\n");
        }
        imports.stream()
                .filter(name ->
                        dot < 0 || !name.substring(0, name.lastIndexOf('.')).equals(qualified.substring(0, dot)))
                .forEach(name -> header.append("import ").append(name).append(";\n"));
        return header.append('\n').toString();
    }

    private void definition() {
        doc("The shape as a value, for casts and for code that works with any shape.");
        line("public static final " + query("ShapeType") + "<Node, NodeSet, Data> SHAPE =");
        line("        new ShapeType<>(define(), Node::new, NodeSet::new, Data::new);");
        if (shape.isGraphRecord()) {
            line("");
            line("private static final " + query("GraphType") + "<Data> GRAPH = new GraphType<>(SHAPE);");
        }
        line("");
        open("private static " + core("shape.ShapeDefinition") + " define()");
        PackageInfo info = shape.packageInfo();
        String baseUri =
                info.baseUri().equals(PackageInfo.DEFAULT_BASE_URI) ? "" : ", " + Source.string(info.baseUri());
        line("return ShapeDefinition.builder(new " + core("shape.PackageInfo") + "(" + Source.string(info.name())
                + baseUri + "), " + Source.string(shape.name()) + ")");
        shape.options().forEach(option -> line("        ." + option));
        for (PropertyModel property : shape.properties()) {
            if (property.disallowed()) {
                line("        .disallow(" + Source.string(property.label()) + ")");
                continue;
            }
            core("shape.PropertyDefinition");
            line("        .property(" + property.start());
            property.options().forEach(option -> {
                if (option.code().contains("Ref.of(")) {
                    core("Ref");
                }
                if (option.code().contains("LocalDate.parse(")) {
                    use("java.time.LocalDate");
                } else if (option.code().contains("Instant.parse(")) {
                    use("java.time.Instant");
                }
                if (option.code().contains("NodeKind.")) {
                    core("shape.NodeKind");
                }
                line("                ." + option.code());
            });
            out.setLength(out.length() - 1);
            out.append(")\n");
        }
        line("        .build();");
        close();
    }

    private void readOperations() {
        String select = query("Select") + "<Node>";
        String function = "java.util.function.Function";
        operation("Starts a query with nothing selected.", select, "select()", "select()");
        operation(
                "Selects one property, or several with {@code fields(…)}.",
                select,
                "select(" + use(function) + "<? super Node, ? extends " + query("Selection") + "> selection)",
                "select(selection)");
        operation(
                "Selects properties by label: {@code select(\"name\", \"friends.name\")}.",
                select,
                "select(String... paths)",
                "select(paths)");
        operation("Selects the fields of a set.", select, "select(" + query("FieldSet") + " fields)", "select(fields)");
        operation("Selects every property.", select, "selectAll()", "selectAll()");
        if (!shape.isGraphRecord()) {
            operation("Asks how many nodes there are.", query("Count"), "count()", "count()");
            operation(
                    "Asks whether a node of this shape exists.",
                    query("Ask"),
                    "exists(" + query("NodeReference") + " id)",
                    "exists(id)");
            operation(
                    "Asks whether a node of this shape exists; the id is a full IRI or a prefixed name.",
                    "Ask",
                    "exists(String id)",
                    "exists(id)");
        }
    }

    private void writeOperations() {
        String build = "java.util.function.Function<? super Data, ? extends Data>"
                .replace("java.util.function.Function", use("java.util.function.Function"));
        String buildFrom = use("java.util.function.BiFunction") + "<? super Data, ? super Node, ? extends Data>";
        String update = query("UpdateTarget") + "<Node>";
        String upsert = query("UpsertTarget");
        dataOperation();
        operation(
                "Creates a node: {@code create(d -> d" + example() + ")}.",
                query("Create"),
                "create(" + build + " describe)",
                "create(describe)");
        operation("Creates a node.", "Create", "create(Data node)", "create(node)");
        operation(
                "Changes nodes; say which next, with {@code forId}, {@code where} or {@code forAll}.",
                update,
                "update(" + build + " describe)",
                "update(describe)");
        operation(
                "Changes nodes, computing from what they have now: the second parameter is the node as it is.",
                update,
                "update(" + buildFrom + " describe)",
                "update(describe)");
        operation("Changes nodes.", update, "update(Data changes)", "update(changes)");
        operation(
                "Changes a node, or creates it when it does not exist; say which next, with {@code forId}.",
                upsert,
                "upsert(" + build + " describe)",
                "upsert(describe)");
        operation(
                "Changes a node, or creates it, computing from what it has now.",
                upsert,
                "upsert(" + buildFrom + " describe)",
                "upsert(describe)");
        operation("Changes a node, or creates it.", upsert, "upsert(Data changes)", "upsert(changes)");
        String delete = query("Delete");
        operation(
                "Deletes nodes.", delete, "delete(NodeReference first, NodeReference... more)", "delete(first, more)");
        operation(
                "Deletes nodes; the ids are full IRIs or prefixed names.",
                delete,
                "delete(String first, String... more)",
                "delete(first, more)");
        operation(
                "Deletes the nodes in a collection, which must not be empty.",
                delete,
                "delete(" + use("java.util.Collection") + "<? extends NodeReference> ids)",
                "delete(ids)");
        operation("Deletes every node of this shape.", delete, "deleteAll()", "deleteAll()");
        operation(
                "Deletes the nodes that meet a condition.",
                query("ConditionalMutation") + "<Node>",
                "deleteWhere(Function<? super Node, ? extends " + query("Condition") + "> condition)",
                "deleteWhere(condition)");
    }

    private void rootOperations() {
        operation(
                "Asks whether a node exists, whatever its shape.",
                query("Ask"),
                "exists(" + query("NodeReference") + " id)",
                "Ask.node(id)",
                "");
        operation(
                "Asks whether a node exists, whatever its shape; the id is a full IRI or a prefixed name.",
                "Ask",
                "exists(String id)",
                "Ask.node(" + query("Linked") + ".iri(id))",
                "");
        String delete = query("Delete");
        operation(
                "Deletes nodes, whatever their shape.",
                delete,
                "delete(NodeReference first, NodeReference... more)",
                "Delete.nodes(first, more)",
                "");
        operation(
                "Deletes nodes, whatever their shape; the ids are full IRIs or prefixed names.",
                delete,
                "delete(String first, String... more)",
                "Delete.nodes(first, more)",
                "");
        operation(
                "Deletes the nodes in a collection, which must not be empty.",
                delete,
                "delete(" + use("java.util.Collection") + "<? extends NodeReference> ids)",
                "Delete.nodes(ids)",
                "");
        dataOperation();
    }

    private void dataOperation() {
        operation("An empty description of a node.", "Data", "data()", "data()");
    }

    private void graphOperations() {
        String build = use("java.util.function.Function") + "<? super Data, ? extends Data> describe";
        String content = core("graph.GraphContent") + " content";
        String patch = core("graph.GraphPatch") + " patch";
        operation("Creates an empty graph.", query("GraphCreate"), "create(String graph)", "create(graph)", "GRAPH.");
        operation(
                "Creates a graph with a record.",
                "GraphCreate",
                "create(String graph, " + build + ")",
                "create(graph, describe)",
                "GRAPH.");
        operation(
                "Changes the record of a graph.",
                query("GraphUpdate"),
                "update(String graph, " + build + ")",
                "update(graph, describe)",
                "GRAPH.");
        operation(
                "Replaces everything in a graph.",
                query("GraphQuery"),
                "replaceContent(String graph, " + content + ")",
                "replaceContent(graph, content)",
                "GRAPH.");
        operation(
                "Inserts and deletes triples in a graph.",
                "GraphQuery",
                "patchContent(String graph, " + patch + ")",
                "patchContent(graph, patch)",
                "GRAPH.");
        operation("Drops a graph with its record.", "GraphQuery", "delete(String graph)", "delete(graph)", "GRAPH.");
        operation(
                "Reads the triples of a graph.",
                query("Triples"),
                "readContent(String graph)",
                "readContent(graph)",
                "GRAPH.");
    }

    private void operation(String doc, String type, String signature, String call) {
        operation(doc, type, signature, call, "SHAPE.");
    }

    private void operation(String doc, String type, String signature, String call, String target) {
        line("");
        doc(doc);
        open("public static " + type + " " + signature);
        line("return " + target + call + ";");
        close();
    }

    /** The first property that can be set to a string, for an example. */
    private String example() {
        return properties.stream()
                .filter(property -> property.type().kind() == Kind.STRING && !property.disallowed())
                .findFirst()
                .map(property -> "." + setter(property) + "(\"…\")")
                .orElse("");
    }

    private void node() {
        line("");
        doc("One node, with its properties.");
        open("public static final class Node extends " + query("NodePath") + "<Node>");
        for (PropertyModel property : properties) {
            if (isField(property)) {
                line("");
                doc(meaning(property));
                line("public final " + fieldType(property, false) + " " + property.member() + ";");
            }
        }
        line("");
        doc("For generated models.");
        open("public Node(" + query("Route") + " place)");
        line("super(place);");
        for (PropertyModel property : properties) {
            if (isField(property)) {
                line("this." + property.member() + " = " + fieldFactory(property, false) + "("
                        + Source.string(property.label()) + ");");
            }
        }
        close();
        for (PropertyModel property : properties) {
            if (!isField(property)) {
                boolean set = property.type().many() == Many.SET;
                relation(property, relatedModel(property) + (set ? ".NodeSet" : ".Node"));
            }
        }
        line("");
        line("@Override");
        open("protected Node self(Route place)");
        line("return new Node(place);");
        close();
        close();
    }

    private void nodeSet() {
        line("");
        doc("A set of nodes, with the properties of its members.");
        open("public static final class NodeSet extends " + query("NodeSetPath") + "<Node, NodeSet>");
        for (PropertyModel property : properties) {
            if (isField(property)) {
                line("");
                doc(meaning(property));
                line("public final " + fieldType(property, true) + " " + property.member() + ";");
            }
        }
        line("");
        doc("For generated models.");
        open("public NodeSet(Route place)");
        line("super(place);");
        for (PropertyModel property : properties) {
            if (isField(property)) {
                line("this." + property.member() + " = " + fieldFactory(property, true) + "("
                        + Source.string(property.label()) + ");");
            }
        }
        close();
        for (PropertyModel property : properties) {
            if (!isField(property)) {
                relation(property, relatedModel(property) + ".NodeSet");
            }
        }
        line("");
        line("@Override");
        open("protected Node member(Route place)");
        line("return new Node(place);");
        close();
        line("");
        line("@Override");
        open("protected NodeSet self(Route place)");
        line("return new NodeSet(place);");
        close();
        close();
    }

    private void relation(PropertyModel property, String type) {
        String member = PATH_METHODS.contains(property.member()) ? property.member() + "_" : property.member();
        line("");
        doc(meaning(property));
        open("public " + type + " " + member + "()");
        line("return new " + type + "(to(" + Source.string(property.label()) + "));");
        close();
    }

    /** Literals and lists are fields. Relations are methods, as a shape may lead to itself. */
    private static boolean isField(PropertyModel property) {
        Kind kind = property.type().kind();
        return property.type().many() == Many.LIST || (kind != Kind.NODE && kind != Kind.ANY);
    }

    private String fieldType(PropertyModel property, boolean ofSet) {
        ValueType type = property.type();
        if (type.many() == Many.LIST) {
            return query("ListPath");
        }
        String set = ofSet || type.many() == Many.SET ? "Set" : "";
        return switch (type.kind()) {
            case NUMBER -> query("Number" + set + "Path");
            case BOOLEAN -> query("Boolean" + set + "Path");
            case DATE -> query("DateTime" + set + "Path") + "<" + use(type.javaType()) + ">";
            case LITERAL -> query("Any" + set + "Path");
            default -> query("String" + set + "Path");
        };
    }

    private static String fieldFactory(PropertyModel property, boolean ofSet) {
        ValueType type = property.type();
        if (type.many() == Many.LIST) {
            return "list";
        }
        String set = ofSet || type.many() == Many.SET ? "s" : "";
        return switch (type.kind()) {
            case NUMBER -> "number" + set;
            case BOOLEAN -> "bool" + set;
            case DATE -> "dateTime" + set;
            case LITERAL -> "value" + set;
            default -> "string" + set;
        };
    }

    private static String relatedModel(PropertyModel property) {
        return property.type().shape() == null
                ? "cm.linked.shape.Shape_"
                : Source.modelName(property.type().shape());
    }

    private void data() {
        line("");
        doc("A description of a node to create, or of changes to one.");
        open("public static final class Data extends " + query("NodeData") + "<Data>");
        line("");
        open("private Data(NodeData.State state)");
        line("super(state);");
        close();
        for (PropertyModel property : properties) {
            if (!property.disallowed()) {
                setters(property);
            }
        }
        line("");
        line("@Override");
        open("protected Data self(NodeData.State changed)");
        line("return new Data(changed);");
        close();
        close();
    }

    private static String setter(PropertyModel property) {
        return DATA_METHODS.contains(property.member()) ? property.member() + "_" : property.member();
    }

    private void setters(PropertyModel property) {
        String name = setter(property);
        String label = Source.string(property.label());
        String value = valueType(property);
        String expression = expressionType(property);
        String subject = "{@code " + property.label() + "}";
        if (property.type().many() == Many.ONE) {
            setter("Sets " + subject + ".", name + "(" + value + " value)", "set(" + label + ", value)");
        } else {
            String all = property.type().many() == Many.LIST
                    ? "Sets the members of the list " + subject + ", in order."
                    : "Sets all values of " + subject + ".";
            use("java.util.List");
            setter(all, name + "(" + value + "... values)", "set(" + label + ", List.of(values))");
            setter(
                    all,
                    name + "(" + use("java.util.Collection") + "<? extends " + value + "> values)",
                    "set(" + label + ", values)");
        }
        if (expression != null) {
            setter(
                    "Sets " + subject + " to something computed.",
                    name + "(" + expression + " value)",
                    "set(" + label + ", value)");
        }
        boolean described = property.type().shape() != null;
        String function = described ? use("java.util.function.Function") : null;
        String model = described ? Source.modelName(property.type().shape()) : null;
        String builder = function + "<? super " + model + ".Data, ? extends " + model + ".Data> describe";
        String applied = "describe.apply(" + model + ".data())";
        boolean many = property.type().many() == Many.SET;
        if (described) {
            setter(
                    many
                            ? "Sets " + subject + " to one node, described here."
                            : "Describes the node of " + subject + ".",
                    name + "(" + builder + ")",
                    "set(" + label + ", " + (many ? "List.of(" + applied + ")" : applied) + ")");
        }
        String capitalized = Source.capitalized(property.member());
        if (isFree("unset" + capitalized)) {
            setter("Clears " + subject + ".", "unset" + capitalized + "()", "unset(" + label + ")");
        }
        if (described && many) {
            if (isFree("add" + capitalized)) {
                setter(
                        "Adds nodes to " + subject + ".",
                        "add" + capitalized + "(" + value + "... nodes)",
                        "add(" + label + ", nodes)");
                setter(
                        "Adds a node to " + subject + ", described here.",
                        "add" + capitalized + "(" + builder + ")",
                        "add(" + label + ", " + applied + ")");
            }
            if (isFree("remove" + capitalized)) {
                setter(
                        "Takes nodes away from " + subject + ".",
                        "remove" + capitalized + "(" + query("NodeReference") + "... nodes)",
                        "remove(" + label + ", nodes)");
            }
        }
    }

    private boolean isFree(String method) {
        return properties.stream().noneMatch(property -> setter(property).equals(method));
    }

    private void setter(String doc, String signature, String call) {
        line("");
        doc(doc);
        open("public Data " + signature);
        line("return " + call + ";");
        close();
    }

    private String valueType(PropertyModel property) {
        ValueType type = property.type();
        return switch (type.kind()) {
            case STRING -> "String";
            case NUMBER -> "Number";
            case BOOLEAN -> "Boolean";
            case DATE -> use(type.javaType());
            case NODE -> type.many() == Many.LIST ? query("NodeReference") : query("NodeValue");
            case LITERAL, ANY -> "Object";
        };
    }

    private String expressionType(PropertyModel property) {
        if (property.type().many() == Many.LIST) {
            return null;
        }
        return switch (property.type().kind()) {
            case STRING -> query("StringExpression");
            case NUMBER -> query("NumberExpression");
            case BOOLEAN -> query("BooleanExpression");
            case DATE -> query("DateTimeExpression") + "<?>";
            case NODE, LITERAL, ANY -> null;
        };
    }

    private void provider() {
        line("");
        doc("Announces the shape to {@link cm.linked.shape.ShapeRegistry}.");
        open("public static final class Provider implements " + core("shape.ShapeProvider"));
        line("");
        doc("For {@link java.util.ServiceLoader}.");
        line("public Provider() {}");
        line("");
        line("@Override");
        open("public ShapeDefinition shape()");
        line("return SHAPE.definition();");
        close();
        close();
    }

    private static String meaning(PropertyModel property) {
        return property.doc() == null ? "The property {@code " + property.label() + "}." : property.doc();
    }

    private String query(String name) {
        return core("query." + name);
    }

    private String core(String name) {
        return use("cm.linked." + name);
    }

    /** Imports a class of the library or the JDK and gives its simple name. Classes of others are written in full. */
    private String use(String qualified) {
        imports.add(qualified);
        return qualified.substring(qualified.lastIndexOf('.') + 1);
    }

    private void doc(String text) {
        line("/** " + text + " */");
    }

    private void open(String text) {
        line(text + " {");
        depth++;
    }

    private void close() {
        depth--;
        line("}");
    }

    private void line(String text) {
        out.append(text.isEmpty() ? "" : "    ".repeat(depth)).append(text).append('\n');
    }
}
