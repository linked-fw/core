package cm.linked.processor;

import javax.lang.model.element.Element;

/** A shape is declared in a way that no model can be generated for; the message goes to the developer. */
final class DeclarationException extends Exception {

    private static final long serialVersionUID = 1L;

    private final transient Element element;

    DeclarationException(Element element, String message) {
        super(message);
        this.element = element;
    }

    /** What to point at in the source. */
    Element element() {
        return element;
    }
}
