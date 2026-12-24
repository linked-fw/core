package cm.linked.processor;

import cm.linked.ontology.Ontology;
import cm.linked.shape.PackageInfo;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import javax.lang.model.element.Modifier;
import javax.lang.model.element.TypeElement;
import javax.lang.model.element.VariableElement;
import javax.lang.model.util.ElementFilter;

/**
 * A class with the terms of a vocabulary.
 *
 * @param type the class
 * @param ontology what it declares, without the data
 * @param files the names of its data files
 */
record OntologyModel(TypeElement type, Ontology ontology, List<String> files) {

    private static final String NAMESPACE = "NAMESPACE";

    static OntologyModel read(TypeElement type, PackageInfo info) throws DeclarationException {
        Map<String, String> constants = new TreeMap<>();
        for (VariableElement field : ElementFilter.fieldsIn(type.getEnclosedElements())) {
            if (field.getConstantValue() instanceof String value
                    && field.getModifiers().contains(Modifier.STATIC)
                    && !field.getModifiers().contains(Modifier.PRIVATE)) {
                constants.put(field.getSimpleName().toString(), value);
            }
        }
        String namespace = constants.remove(NAMESPACE);
        if (namespace == null) {
            throw new DeclarationException(
                    type,
                    "An ontology needs its namespace: public static final String NAMESPACE = \"https://…/\"; and terms "
                            + "that start with it, such as public static final String name = NAMESPACE + \"name\";");
        }
        constants.values().removeIf(term -> !term.startsWith(namespace));
        Annotations.Values values = Annotations.find(type, Annotations.LINKED_ONTOLOGY);
        try {
            Ontology ontology = Ontology.of(info, values.text("name"), namespace, constants);
            String prefix = values.text("suggestedPrefix");
            return new OntologyModel(
                    type, prefix == null ? ontology : ontology.withSuggestedPrefix(prefix), values.texts("data"));
        } catch (IllegalArgumentException e) {
            throw new DeclarationException(type, e.getMessage());
        }
    }

    String name() {
        return ontology.name();
    }

    private String packageInfo() {
        PackageInfo info = ontology.packageInfo();
        return info.baseUri().equals(PackageInfo.DEFAULT_BASE_URI)
                ? Source.string(info.name())
                : "new cm.linked.shape.PackageInfo(" + Source.string(info.name()) + ", " + Source.string(info.baseUri())
                        + ")";
    }

    /** What no other ontology may have. */
    String key() {
        return ontology.packageName() + " " + name();
    }

    /** The source of the class that announces the ontology. */
    String write() {
        String qualified = Source.modelName(type);
        int dot = qualified.lastIndexOf('.');
        StringBuilder out = new StringBuilder("// Generated from ")
                .append(type.getQualifiedName())
                .append(" by linked-processor. Do not edit.\n");
        if (dot >= 0) {
            out.append("package ").append(qualified, 0, dot).append(";\n\n");
        }
        out.append("/** Announces the ontology {@link ")
                .append(type.getQualifiedName())
                .append("}. */\n@cm.linked.shape.ModelOf(")
                .append(Source.string(type.getQualifiedName().toString()))
                .append(")\npublic final class ")
                .append(qualified.substring(dot + 1))
                .append(" {\n\n    private ")
                .append(qualified.substring(dot + 1))
                .append("() {}\n\n    /** Announces the ontology to {@link cm.linked.ontology.Ontologies}. */\n")
                .append("    public static final class Provider implements cm.linked.ontology.OntologyProvider {\n\n")
                .append("        /** For {@link java.util.ServiceLoader}. */\n        public Provider() {}\n\n")
                .append("        @Override\n        public cm.linked.ontology.Ontology ontology() {\n")
                .append("            java.util.Map<String, String> terms = new java.util.HashMap<>();\n");
        ontology.terms().forEach((term, iri) -> out.append("            terms.put(")
                .append(Source.string(term))
                .append(", ")
                .append(Source.string(iri))
                .append(");\n"));
        out.append("            return cm.linked.ontology.Ontology.of(")
                .append(packageInfo())
                .append(", ")
                .append(Source.string(ontology.name()))
                .append(", ")
                .append(Source.string(ontology.namespace()))
                .append(", terms)");
        ontology.suggestedPrefix().ifPresent(prefix -> out.append("\n                    .withSuggestedPrefix(")
                .append(Source.string(prefix))
                .append(")"));
        if (!files.isEmpty()) {
            // The class has to ask for its own files: a module does not open them to others.
            out.append("\n                    .withData(file -> ")
                    .append(type.getQualifiedName())
                    .append(".class.getResourceAsStream(file)");
            files.forEach(file -> out.append(", ").append(Source.string(file)));
            out.append(")");
        }
        return out.append(";\n        }\n    }\n}\n").toString();
    }
}
