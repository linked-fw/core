package cm.linked.graph;

import cm.linked.wire.DebugText;
import java.util.Objects;

/**
 * Triples as text.
 *
 * @param mediaType the media type of the text
 * @param text the triples
 * @param textFirst whether the JSON has the text before the media type; it means the same
 */
public record GraphContent(String mediaType, String text, boolean textFirst) {

    /** Checks that neither is missing. */
    public GraphContent {
        Objects.requireNonNull(mediaType, "mediaType");
        DebugText.value(Objects.requireNonNull(text, "text"));
    }

    /** Triples in any format. */
    public GraphContent(String mediaType, String text) {
        this(mediaType, text, false);
    }

    /** The same triples, with the text first in the JSON: for bytes equal to those of a caller who wrote it so. */
    public GraphContent withTextFirst() {
        return new GraphContent(mediaType, text, true);
    }

    /** Triples in Turtle. */
    public static GraphContent turtle(String text) {
        return new GraphContent("text/turtle", text);
    }

    /** Triples in N-Triples. */
    public static GraphContent nTriples(String text) {
        return new GraphContent("application/n-triples", text);
    }
}
