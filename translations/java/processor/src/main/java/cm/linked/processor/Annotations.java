package cm.linked.processor;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.lang.model.element.AnnotationMirror;
import javax.lang.model.element.AnnotationValue;
import javax.lang.model.element.Element;
import javax.lang.model.element.TypeElement;

/** Reads annotations without loading the classes they mention. */
final class Annotations {

    static final String LINKED_SHAPE = "cm.linked.shape.LinkedShape";
    static final String LINKED_PACKAGE = "cm.linked.shape.LinkedPackage";
    static final String LITERAL_PROPERTY = "cm.linked.shape.LiteralProperty";
    static final String OBJECT_PROPERTY = "cm.linked.shape.ObjectProperty";
    static final String LINKED_PROPERTY = "cm.linked.shape.LinkedProperty";
    static final String LINKED_ONTOLOGY = "cm.linked.ontology.LinkedOntology";
    static final String MODEL_OF = "cm.linked.shape.ModelOf";
    static final String DISALLOWED = "cm.linked.shape.Disallowed";

    private Annotations() {}

    /** The values given in an annotation, or {@code null} when the element does not have it. */
    static Values find(Element element, String annotation) {
        for (AnnotationMirror mirror : element.getAnnotationMirrors()) {
            TypeElement type = (TypeElement) mirror.getAnnotationType().asElement();
            if (type.getQualifiedName().contentEquals(annotation)) {
                Map<String, Object> given = new HashMap<>();
                mirror.getElementValues()
                        .forEach((method, value) ->
                                given.put(method.getSimpleName().toString(), plain(value)));
                return new Values(given);
            }
        }
        return null;
    }

    /** The values of the annotation that declares a property, or {@code null} when there is none. */
    static Values property(Element method) {
        for (String annotation : List.of(LITERAL_PROPERTY, OBJECT_PROPERTY, LINKED_PROPERTY)) {
            Values values = find(method, annotation);
            if (values != null) {
                return values;
            }
        }
        return null;
    }

    private static Object plain(AnnotationValue value) {
        Object content = value.getValue();
        if (content instanceof List<?> items) {
            return items.stream()
                    .map(item -> plain((AnnotationValue) item).toString())
                    .toList();
        }
        // An enum constant is an element here; its name is what counts.
        return content instanceof Element constant ? constant.getSimpleName().toString() : content;
    }

    /** The values given in one annotation; those left out are absent. */
    record Values(Map<String, Object> given) {

        /** A string, or {@code null} when it is absent or empty. */
        String text(String name) {
            Object value = given.get(name);
            return value == null || value.equals("") ? null : (String) value;
        }

        boolean flag(String name) {
            return Boolean.TRUE.equals(given.get(name));
        }

        /** Whether a flag is given, and false. */
        boolean denies(String name) {
            return Boolean.FALSE.equals(given.get(name));
        }

        /** A whole number, or {@code null} when it is absent. */
        Integer count(String name) {
            return (Integer) given.get(name);
        }

        /** A number, or {@code null} when it is absent. */
        Double number(String name) {
            return (Double) given.get(name);
        }

        /** Strings, or the names of enum constants. */
        @SuppressWarnings("unchecked")
        List<String> texts(String name) {
            return (List<String>) given.getOrDefault(name, List.of());
        }
    }
}
