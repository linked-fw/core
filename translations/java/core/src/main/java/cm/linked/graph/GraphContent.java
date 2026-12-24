package cm.linked.graph;

import cm.linked.wire.DebugText;
import java.util.Objects;

/**
 * Triples as text.
 *
 * @param mediaType the media type of the text
 * @param text the triples
 */
public record GraphContent(String mediaType, String text) {

    /** Checks that neither is missing. */
    public GraphContent {
        Objects.requireNonNull(mediaType, "mediaType");
        DebugText.value(Objects.requireNonNull(text, "text"));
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
