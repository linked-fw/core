package cm.linked.processor;

import cm.linked.processor.PropertyModel.Option;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javax.lang.model.element.Element;
import javax.lang.model.element.ElementKind;
import javax.lang.model.element.ExecutableElement;
import javax.lang.model.element.Modifier;
import javax.lang.model.element.PackageElement;
import javax.lang.model.element.TypeElement;
import javax.lang.model.type.DeclaredType;
import javax.lang.model.type.TypeMirror;
import javax.lang.model.util.ElementFilter;
import javax.lang.model.util.Elements;

/** Reads shape interfaces, from source or from class files, and has the core library check them. */
final class ShapeReader {

    private final Elements elements;
    private final Map<String, ShapeModel> read = new HashMap<>();
    private final Set<String> reading = new HashSet<>();

    ShapeReader(Elements elements) {
        this.elements = elements;
    }

    /** Reads a shape and those it extends. */
    ShapeModel read(TypeElement type) throws DeclarationException {
        String key = type.getQualifiedName().toString();
        ShapeModel known = read.get(key);
        if (known != null) {
            return known;
        }
        if (!reading.add(key)) {
            throw new DeclarationException(type, "A shape cannot extend itself.");
        }
        try {
            ShapeModel model = readNew(type);
            read.put(key, model);
            return model;
        } finally {
            reading.remove(key);
        }
    }

    /** Checks what involves the shapes of values, which may not have been read when the shape itself was. */
    void checkValueShapes(ShapeModel shape) throws DeclarationException {
        try {
            shape.definition().checkValueShapes();
        } catch (ShapeException e) {
            throw at(e, shape.type(), shape.properties());
        } catch (UnreadableShape e) {
            // The shape of the values has an error of its own, which is reported there.
            return;
        }
    }

    private ShapeModel readNew(TypeElement type) throws DeclarationException {
        checkForm(type);
        ShapeModel parent = parent(type);
        PackageInfo packageInfo = packageInfo(type);
        Annotations.Values shape = Annotations.find(type, Annotations.LINKED_SHAPE);
        String name = shape.text("name") == null ? type.getSimpleName().toString() : shape.text("name");
        List<PropertyModel> properties = properties(type, parent);

        List<String> code = new ArrayList<>();
        ShapeDefinition.Builder builder = ShapeDefinition.builder(packageInfo, name);
        if (parent != null) {
            builder.parent(parent.definition());
            code.add("parent(" + parent.qualifiedModelName() + ".SHAPE.definition())");
        }
        String targetClass = shape.text("targetClass");
        if (targetClass != null) {
            PropertyOptions.checkIri(type, "targetClass", targetClass);
            builder.targetClass(targetClass);
            code.add("targetClass(" + Source.string(targetClass) + ")");
        }
        if (shape.text("description") != null) {
            builder.description(shape.text("description"));
            code.add("description(" + Source.string(shape.text("description")) + ")");
        }
        if (shape.flag("sharedTargetClass")) {
            builder.sharedTargetClass();
            code.add("sharedTargetClass()");
        }
        if (shape.flag("dependent")) {
            builder.dependent();
            code.add("dependent()");
        }
        List<String> ignored = shape.texts("ignoredProperties");
        if (shape.given().containsKey("closed")) {
            builder.closed(shape.flag("closed"));
            code.add("closed(" + shape.flag("closed") + ")");
        }
        if (!ignored.isEmpty()) {
            if (!shape.flag("closed")) {
                throw new DeclarationException(type, "ignoredProperties only means something with closed = true.");
            }
            for (String iri : ignored) {
                PropertyOptions.checkIri(type, "ignoredProperties", iri);
            }
            builder.ignoredProperties(ignored.toArray(String[]::new));
            code.add("ignoredProperties("
                    + String.join(", ", ignored.stream().map(Source::string).toList()) + ")");
        }
        code.add("declaredBy(" + Source.string(type.getQualifiedName().toString()) + ")");
        if (shape.denies("discovered")) {
            code.add("notDiscovered()");
        }
        try {
            for (PropertyModel property : properties) {
                if (property.disallowed()) {
                    builder.disallow(property.label());
                } else {
                    builder.property(define(property));
                }
            }
            return new ShapeModel(type, parent, packageInfo, name, code, properties, builder.build());
        } catch (ShapeException e) {
            throw at(e, type, properties);
        }
    }

    private static PropertyDefinition.Builder define(PropertyModel property) throws DeclarationException {
        try {
            return property.define();
        } catch (ShapeException e) {
            throw e;
        } catch (IllegalArgumentException e) {
            throw new DeclarationException(property.method(), e.getMessage());
        }
    }

    private static DeclarationException at(ShapeException e, TypeElement type, List<PropertyModel> properties) {
        Element element = properties.stream()
                .filter(property -> property.label().equals(e.label()))
                .map(property -> (Element) property.method())
                .findFirst()
                .orElse(type);
        return new DeclarationException(element, e.getMessage());
    }

    private static void checkForm(TypeElement type) throws DeclarationException {
        if (type.getKind() != ElementKind.INTERFACE) {
            throw new DeclarationException(
                    type,
                    "A shape is an interface with a method for each property: interface " + type.getSimpleName()
                            + " extends Shape { @LiteralProperty(path = \"…\") String name(); }");
        }
        if (!type.getTypeParameters().isEmpty()) {
            throw new DeclarationException(type, "A shape cannot have type parameters.");
        }
        if (type.getModifiers().contains(Modifier.PRIVATE)) {
            throw new DeclarationException(type, "A shape cannot be private: its generated model needs it.");
        }
    }

    private ShapeModel parent(TypeElement type) throws DeclarationException {
        if (type.getQualifiedName().contentEquals(ValueType.SHAPE)) {
            return null;
        }
        List<? extends TypeMirror> parents = type.getInterfaces();
        if (parents.size() != 1) {
            throw new DeclarationException(
                    type,
                    parents.isEmpty()
                            ? "A shape extends Shape, or another shape."
                            : "A shape extends one other shape; this one extends " + parents.size() + ".");
        }
        TypeElement parent = (TypeElement) ((DeclaredType) parents.get(0)).asElement();
        if (Annotations.find(parent, Annotations.LINKED_SHAPE) == null) {
            throw new DeclarationException(
                    type,
                    "A shape extends Shape, or another shape; " + parent.getSimpleName() + " is no @LinkedShape.");
        }
        return read(parent);
    }

    PackageInfo packageInfo(TypeElement type) throws DeclarationException {
        PackageElement own = elements.getPackageOf(type);
        String name = own.getQualifiedName().toString();
        while (true) {
            PackageElement candidate = elements.getPackageElement(name);
            Annotations.Values values =
                    candidate == null ? null : Annotations.find(candidate, Annotations.LINKED_PACKAGE);
            if (values != null) {
                String baseUri = values.text("baseUri");
                return baseUri == null
                        ? new PackageInfo(values.text("name"))
                        : new PackageInfo(values.text("name"), baseUri);
            }
            int dot = name.lastIndexOf('.');
            if (dot < 0) {
                throw new DeclarationException(
                        type,
                        "This needs the name of its linked package. Add a package-info.java with "
                                + "@LinkedPackage(name = \"@acme/crm\") to " + own + " or a package above it.");
            }
            name = name.substring(0, dot);
        }
    }

    private List<PropertyModel> properties(TypeElement type, ShapeModel parent) throws DeclarationException {
        Map<String, PropertyModel> inherited = new HashMap<>();
        if (parent != null) {
            parent.allProperties().values().forEach(property -> inherited.put(property.member(), property));
        }
        Map<String, PropertyModel> properties = new LinkedHashMap<>();
        for (ExecutableElement method : ElementFilter.methodsIn(type.getEnclosedElements())) {
            if (!method.getModifiers().contains(Modifier.ABSTRACT)) {
                checkNoProperty(method);
                continue;
            } else if (method.getSimpleName().contentEquals("id")) {
                if (parent == null) {
                    continue;
                }
                throw new DeclarationException(
                        method,
                        "Every shape has id(), which is the IRI of the node. Give the method another name; with "
                                + "label = \"id\" the property keeps this one in queries.");
            }
            PropertyModel redeclared = inherited.get(method.getSimpleName().toString());
            PropertyDefinition narrowed =
                    redeclared == null ? null : parent.definition().findProperty(redeclared.label());
            PropertyModel property = property(method, redeclared, narrowed);
            if (properties.putIfAbsent(property.label(), property) != null) {
                throw new DeclarationException(
                        method, "Another method of this shape has the label '" + property.label() + "' too.");
            }
        }
        return List.copyOf(properties.values());
    }

    /** Refuses a property with a body, which would be left out of the shape without a word. */
    private static void checkNoProperty(ExecutableElement method) throws DeclarationException {
        if (Annotations.property(method) != null || Annotations.find(method, Annotations.DISALLOWED) != null) {
            throw new DeclarationException(
                    method,
                    "A property is a method without a body, and not static or private: " + method.getReturnType() + " "
                            + method.getSimpleName() + "();");
        }
    }

    private PropertyModel property(ExecutableElement method, PropertyModel inherited, PropertyDefinition narrowed)
            throws DeclarationException {
        String member = method.getSimpleName().toString();
        Annotations.Values values = Annotations.property(method);
        boolean disallowed = Annotations.find(method, Annotations.DISALLOWED) != null;
        if (values == null && !disallowed) {
            throw new DeclarationException(
                    method,
                    "Method " + member
                            + "() of a shape needs @LiteralProperty(path = …) or @ObjectProperty(path = …), or a body.");
        }
        if (values != null && disallowed) {
            throw new DeclarationException(method, "A property is either declared or @Disallowed, not both.");
        }
        if (!method.getParameters().isEmpty() || !method.getTypeParameters().isEmpty()) {
            throw new DeclarationException(method, "A property is a method without parameters.");
        }
        if (disallowed) {
            String label = inherited == null ? member : inherited.label();
            return new PropertyModel(method, member, label, null, null, null);
        }
        String label = values.text("label");
        if (inherited != null) {
            if (label != null && !label.equals(inherited.label())) {
                throw new DeclarationException(
                        method,
                        "This narrows the inherited property '" + inherited.label() + "', so it keeps that "
                                + "label. Give the method another name to declare another property.");
            }
            label = inherited.label();
        }
        ValueType type = ValueType.of(method, method.getReturnType());
        type = checkAnnotation(method, type);
        if (values.flag("anyShape")) {
            type = type.ofAnyShape(method, elements.getTypeElement(ValueType.SHAPE));
        }
        if (values.texts("nodeKind").equals(List.of("LITERAL"))) {
            type = type.ofLiterals();
        }
        if (inherited != null
                && type.many() == ValueType.Many.SET
                && Integer.valueOf(1).equals(values.count("maxCount"))) {
            type = type.narrowedToOne();
        }
        String text = label == null ? member : label;
        List<Option> options = new PropertyOptions(method, type, narrowed, this).read(values);
        return new PropertyModel(method, member, text, type, options, doc(method, values));
    }

    /** Checks that the annotation is the one for the type, and has {@code Object} mean what it says. */
    private static ValueType checkAnnotation(ExecutableElement method, ValueType type) throws DeclarationException {
        if (Annotations.find(method, Annotations.LITERAL_PROPERTY) != null) {
            if (type.kind() == ValueType.Kind.NODE) {
                throw new DeclarationException(
                        method, "The type of this property is a shape, so it leads to nodes: use @ObjectProperty.");
            }
            return type.ofLiterals();
        }
        if (Annotations.find(method, Annotations.OBJECT_PROPERTY) != null && type.kind() != ValueType.Kind.NODE) {
            throw new DeclarationException(
                    method,
                    type.kind() == ValueType.Kind.ANY
                            ? "Object can be a literal too: declare Shape, or use @LinkedProperty."
                            : "The type of this property is a literal: use @LiteralProperty.");
        }
        return type;
    }

    private String doc(ExecutableElement method, Annotations.Values values) {
        if (values.text("description") != null) {
            return Source.commentText(values.text("description"));
        }
        String comment = elements.getDocComment(method);
        return comment == null || comment.isBlank() ? null : Source.firstSentence(comment);
    }

    /** The definition of a related shape, for the core library to look at. */
    ShapeDefinition definitionOf(TypeElement shape) {
        try {
            return read(shape).definition();
        } catch (DeclarationException e) {
            throw new UnreadableShape(e);
        }
    }

    private static final class UnreadableShape extends RuntimeException {

        private static final long serialVersionUID = 1L;

        private UnreadableShape(DeclarationException cause) {
            super(cause);
        }
    }
}
