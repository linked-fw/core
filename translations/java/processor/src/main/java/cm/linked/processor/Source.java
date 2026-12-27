package cm.linked.processor;

import java.util.Locale;
import javax.lang.model.element.Element;
import javax.lang.model.element.PackageElement;
import javax.lang.model.element.TypeElement;

/** Pieces of Java source. */
final class Source {

    private Source() {}

    /** A string literal. */
    static String string(String text) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : text.toCharArray()) {
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < ' ' || c > '~') {
                        out.append(String.format(Locale.ROOT, "\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.append('"').toString();
    }

    /** The full name of the model generated for a shape: {@code Outer_Inner_} for one that is nested. */
    static String modelName(TypeElement shape) {
        StringBuilder name = new StringBuilder(shape.getSimpleName()).append('_');
        Element outer = shape.getEnclosingElement();
        while (!(outer instanceof PackageElement)) {
            name.insert(0, outer.getSimpleName() + "_");
            outer = outer.getEnclosingElement();
        }
        String packageName = ((PackageElement) outer).getQualifiedName().toString();
        return packageName.isEmpty() ? name.toString() : packageName + "." + name;
    }

    static String capitalized(String name) {
        return name.substring(0, 1).toUpperCase(Locale.ROOT) + name.substring(1);
    }

    /** Text for a comment, with what Javadoc would read as markup written out. */
    static String commentText(String text) {
        return text.strip()
                .replaceAll("\\s+", " ")
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("@", "&#64;")
                .replace("*/", "*&#47;")
                .replace("\\", "&#92;");
    }

    /** The first sentence of a Javadoc comment, without its links and tags. */
    static String firstSentence(String comment) {
        String text = comment.replaceAll("\\{@\\w+\\s+([^}]*)}", "$1")
                .replaceAll("(?s)\\n\\s*(@|<p>).*", "")
                .replaceAll("<[^>]*>", "");
        int end = text.indexOf(". ");
        int lineEnd = text.indexOf(".\n");
        if (lineEnd >= 0 && (end < 0 || lineEnd < end)) {
            end = lineEnd;
        }
        return commentText(end < 0 ? text : text.substring(0, end + 1));
    }
}
