package cm.linked.processor;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.TypeElement;
import javax.lang.model.type.DeclaredType;
import javax.lang.model.type.TypeKind;
import javax.lang.model.type.TypeMirror;
import javax.lang.model.type.WildcardType;

/**
 * What the return type of a property method says.
 *
 * @param kind the kind of one value
 * @param many how many values there are
 * @param javaType the Java type of one value, for dates and typed literals
 * @param datatype the datatype that follows from the type, or {@code null}
 * @param shape the shape interface of the values, or {@code null} when it is unknown
 */
record ValueType(Kind kind, Many many, String javaType, String datatype, TypeElement shape) {

    /** The kind of one value. */
    enum Kind {
        STRING,
        NUMBER,
        BOOLEAN,
        DATE,
        /** Literals of a datatype of their own. */
        TYPED,
        NODE,
        /** Literals of any type. */
        LITERAL,
        /** Literals and nodes. */
        ANY
    }

    /** How many values there are. */
    enum Many {
        ONE,
        SET,
        LIST
    }

    private static final String TYPED_LITERAL = "cm.linked.TypedLiteral";
    static final String SHAPE = "cm.linked.shape.Shape";
    private static final String XSD = "http://www.w3.org/2001/XMLSchema#";

    /** One datatype for each kind, whatever its size, as other languages have fewer types for the same shape. */
    private static final Map<String, String> NUMBERS = Map.ofEntries(
            Map.entry("byte", "integer"),
            Map.entry("short", "integer"),
            Map.entry("int", "integer"),
            Map.entry("long", "integer"),
            Map.entry("float", "double"),
            Map.entry("double", "double"),
            Map.entry("java.lang.Byte", "integer"),
            Map.entry("java.lang.Short", "integer"),
            Map.entry("java.lang.Integer", "integer"),
            Map.entry("java.lang.Long", "integer"),
            Map.entry("java.lang.Float", "double"),
            Map.entry("java.lang.Double", "double"),
            Map.entry("java.math.BigInteger", "integer"),
            Map.entry("java.math.BigDecimal", "decimal"));

    private static final Map<String, String> DATES = Map.of(
            "java.time.Instant", "dateTime",
            "java.time.OffsetDateTime", "dateTime",
            "java.time.ZonedDateTime", "dateTime",
            "java.time.LocalDate", "date");

    private static final Set<String> SETS = Set.of("java.util.Set", "java.util.Collection", "java.lang.Iterable");

    private static final Map<String, String> HINTS = Map.of(
            "java.util.Optional",
            "Declare the value itself: every property may be absent unless it is required.",
            "java.time.LocalDateTime",
            "A date with a time needs its offset. Declare Instant, OffsetDateTime or ZonedDateTime.",
            "java.time.LocalTime",
            "Declare a String with datatype = Xsd.time.",
            "java.util.Date",
            "Declare Instant or LocalDate.",
            "java.net.URI",
            "Declare Shape for a relation to a node, or a String for an IRI that is a literal.",
            "cm.linked.Ref",
            "Declare Shape, or the shape of the node.",
            "java.lang.Number",
            "Declare the type of number, such as Integer or BigDecimal.",
            "java.util.SortedSet",
            "Declare a Set: the order of the values is not stored.",
            "java.util.Map",
            "Declare a relation to a shape with the keys as properties.");

    /** The same with Shape itself as the shape of the values. */
    ValueType ofAnyShape(Element method, TypeElement root) throws DeclarationException {
        if (kind != Kind.NODE || many == Many.LIST || shape != null) {
            throw new DeclarationException(method, "anyShape is for a relation of type Shape or Set<Shape>.");
        }
        return new ValueType(kind, many, javaType, datatype, root);
    }

    /** The same for a property that takes literals only: its model has no properties of nodes. */
    ValueType ofLiterals() {
        return kind == Kind.ANY ? new ValueType(Kind.LITERAL, many, javaType, datatype, shape) : this;
    }

    /** One value, for an inherited set of which a shape allows one: Java keeps the return type. */
    ValueType narrowedToOne() {
        return new ValueType(kind, Many.ONE, javaType, datatype, shape);
    }

    /** The type of what a collection holds, as it is written; {@code null} for any other type. */
    static String memberOf(TypeMirror type) {
        if (type instanceof DeclaredType declared && (isList(type) || SETS.contains(name(type)))) {
            TypeMirror member = declared.getTypeArguments().get(0);
            return (member instanceof WildcardType wildcard ? wildcard.getExtendsBound() : member).toString();
        }
        return null;
    }

    static boolean isList(TypeMirror type) {
        return name(type).equals("java.util.List");
    }

    /** Reads a return type. */
    static ValueType of(Element method, TypeMirror type) throws DeclarationException {
        if (type.getKind() == TypeKind.DECLARED) {
            String name = name(type);
            boolean list = name.equals("java.util.List");
            if (list || SETS.contains(name)) {
                List<? extends TypeMirror> arguments = ((DeclaredType) type).getTypeArguments();
                if (arguments.isEmpty()) {
                    throw new DeclarationException(
                            method, "Say what is in it: " + simple(name) + "<String>, " + simple(name) + "<Shape>, …");
                }
                TypeMirror member = arguments.get(0);
                if (member instanceof WildcardType wildcard && wildcard.getExtendsBound() != null) {
                    member = wildcard.getExtendsBound();
                }
                ValueType one = single(method, member, true);
                if (list && one.shape != null) {
                    throw new DeclarationException(
                            method,
                            "The members of a list have no shape of their own. Declare Set<" + simple(name(member))
                                    + "> when the order does not matter, or List<Shape>.");
                }
                return new ValueType(one.kind, list ? Many.LIST : Many.SET, one.javaType, one.datatype, one.shape);
            }
        }
        return single(method, type, false);
    }

    private static ValueType single(Element method, TypeMirror type, boolean member) throws DeclarationException {
        String name = name(type);
        if (NUMBERS.containsKey(name)) {
            return new ValueType(Kind.NUMBER, Many.ONE, null, XSD + NUMBERS.get(name), null);
        } else if (DATES.containsKey(name)) {
            return new ValueType(Kind.DATE, Many.ONE, name, XSD + DATES.get(name), null);
        }
        switch (name) {
            case "java.lang.String":
                return new ValueType(Kind.STRING, Many.ONE, null, null, null);
            case "boolean", "java.lang.Boolean":
                return new ValueType(Kind.BOOLEAN, Many.ONE, null, XSD + "boolean", null);
            case "java.lang.Object":
                return new ValueType(Kind.ANY, Many.ONE, null, null, null);
            case SHAPE:
                return new ValueType(Kind.NODE, Many.ONE, null, null, declaredByRoot(method));
            default:
        }
        if (type.getKind() == TypeKind.DECLARED) {
            TypeElement element = (TypeElement) ((DeclaredType) type).asElement();
            if (Annotations.find(element, Annotations.LINKED_SHAPE) != null) {
                return new ValueType(Kind.NODE, Many.ONE, null, null, element);
            }
            if (isTypedLiteral(element)) {
                if (!element.getTypeParameters().isEmpty()) {
                    throw new DeclarationException(method, name + " has type parameters, which a literal cannot have.");
                }
                return new ValueType(Kind.TYPED, Many.ONE, name, null, null);
            }
            if (element.getKind() == ElementKind.ENUM) {
                throw new DeclarationException(
                        method,
                        "An enum has no IRI or literal of its own. Declare a String and list the constants with "
                                + "in = {…}, or a relation.");
            }
        }
        throw new DeclarationException(method, unsupported(name, member));
    }

    /** Whether a type is a literal of a datatype of its own, or extends one that is. */
    private static boolean isTypedLiteral(TypeElement element) {
        if (element.getQualifiedName().contentEquals(TYPED_LITERAL)) {
            return true;
        }
        return Stream.concat(Stream.of(element.getSuperclass()), element.getInterfaces().stream())
                .anyMatch(type -> type instanceof DeclaredType declared
                        && declared.asElement() instanceof TypeElement parent
                        && isTypedLiteral(parent));
    }

    /** Shape says nothing about a value, except in Shape itself, where it is a shape like any other. */
    private static TypeElement declaredByRoot(Element method) {
        TypeElement owner = (TypeElement) method.getEnclosingElement();
        return owner.getQualifiedName().contentEquals(SHAPE) ? owner : null;
    }

    private static String unsupported(String name, boolean member) {
        String hint = HINTS.get(name);
        if (hint == null) {
            hint = SETS.contains(name) || name.equals("java.util.List")
                    ? "A collection of collections has no meaning in a graph."
                    : "Annotate it with @LinkedShape if it is a shape, or implement TypedLiteral. Otherwise use String, a number, boolean, a date "
                            + "of java.time, Object, or a Set or List of these.";
        }
        return "A property cannot " + (member ? "hold values of type " : "be of type ") + name + ". " + hint;
    }

    private static String name(TypeMirror type) {
        return type.getKind() == TypeKind.DECLARED
                ? ((TypeElement) ((DeclaredType) type).asElement())
                        .getQualifiedName()
                        .toString()
                : type.toString();
    }

    private static String simple(String name) {
        return name.substring(name.lastIndexOf('.') + 1);
    }
}
