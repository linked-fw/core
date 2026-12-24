package cm.linked.processor;

import cm.linked.shape.PropertyDefinition;
import java.util.List;
import java.util.function.Consumer;
import javax.lang.model.element.ExecutableElement;

/**
 * A property of a shape, as it is declared.
 *
 * @param method the method
 * @param member the name of the method, which names the members of the model
 * @param label the label in queries
 * @param type what the return type says; {@code null} for a disallowed property
 * @param options the options to define it with; {@code null} for a disallowed property
 * @param doc what it means, as the text of a Javadoc comment
 */
record PropertyModel(
        ExecutableElement method, String member, String label, ValueType type, List<Option> options, String doc) {

    boolean disallowed() {
        return options == null;
    }

    /**
     * One option of a property, both to define it with now and to write in the model.
     *
     * @param code the call that sets it
     * @param set sets it
     */
    record Option(String code, Consumer<PropertyDefinition.Builder> set) {}

    /** Defines the property for real, so that the core library checks it. */
    PropertyDefinition.Builder define() {
        PropertyDefinition.Builder builder =
                switch (type.kind()) {
                    case ANY, LITERAL -> PropertyDefinition.untyped(label);
                    case NODE -> PropertyDefinition.relation(label);
                    default -> PropertyDefinition.literal(label);
                };
        options.forEach(option -> option.set().accept(builder));
        return builder;
    }

    String start() {
        String kind =
                switch (type.kind()) {
                    case ANY, LITERAL -> "untyped";
                    case NODE -> "relation";
                    default -> "literal";
                };
        return "PropertyDefinition." + kind + "(" + Source.string(label) + ")";
    }
}
