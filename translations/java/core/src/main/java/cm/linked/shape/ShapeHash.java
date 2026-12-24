package cm.linked.shape;

import cm.linked.shacl.NodeShape_;
import cm.linked.wire.Encoder;
import cm.linked.wire.Internals;
import cm.linked.wire.Json;
import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.Term;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * The hash of a shape, which says whether a stored shape is still the one in the code. Every implementation gives the same
 * hash for the same shape.
 */
public final class ShapeHash {

    private static final String VERSION = "linked-shape-sync/6";

    /** The properties whose values have an order. */
    private static final Set<String> LISTS = Set.of("in", "ignoredProperties");

    /** The properties whose values say by themselves what shape they have. */
    private static final Set<String> OBVIOUS = Set.of("properties", "generatedShapes");

    private ShapeHash() {}

    /**
     * The hash: 64 hexadecimal digits.
     *
     * @throws UnsupportedOperationException when the shape has a path that cannot be stored
     */
    public static String of(ShapeSource shape) {
        ShapeDefinition definition = ShapeDefinition.of(shape);
        return of(definition.id(), Internals.dataOf(NodeShape_.create(ShapeData.complete(definition))));
    }

    static String of(String iri, Data.Description data) {
        return sha256(text(iri, data));
    }

    static String sha256(String text) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Every Java platform has SHA-256.", e);
        }
    }

    /** The text that is hashed: the data in one form, whatever the order it was given in. */
    static String text(String iri, Data.Description data) {
        return VERSION + "\n{\"data\":" + node(data, NodeShape_.SHAPE.definition(), false) + ",\"iri\":"
                + Json.write(iri) + "}";
    }

    private static String node(Data.Description node, ShapeDefinition shape, boolean nested) {
        TreeMap<String, String> entries = new TreeMap<>();
        if (node.id() != null) {
            entries.put("__id", Json.write(node.id()));
        }
        if (nested) {
            entries.put("shape", "c:" + Json.write(shape.id()));
        }
        node.properties().forEach((label, value) -> entries.put(label, property(label, value, shape)));
        return object(entries);
    }

    private static String property(String label, Data value, ShapeDefinition shape) {
        if (value instanceof Data.Items items) {
            List<String> texts = items.items().stream()
                    .map(item -> value(label, item, shape))
                    .toList();
            return LISTS.contains(label)
                    ? "(" + String.join(",", texts) + ")"
                    : texts.stream().sorted().collect(Collectors.joining(",", "[", "]"));
        }
        return value(label, value, shape);
    }

    private static String value(String label, Data value, ShapeDefinition shape) {
        if (value instanceof Data.Description node) {
            ShapeDefinition own = node.shape() == null ? shape.property(label).valueShape() : node.shape();
            return node(node, own, !OBVIOUS.contains(label));
        } else if (value instanceof Data.Unset) {
            return "null";
        }
        Term term = ((Data.Single) value).term();
        if (term instanceof Term.Node node) {
            return "{\"id\":" + Json.write(node.id()) + "}";
        }
        Object plain = ((Term.Value) term).value();
        if (plain instanceof Number) {
            return "n:" + Json.write(plain);
        } else if (plain instanceof Boolean) {
            return "b:" + plain;
        } else if (plain instanceof Instant instant) {
            return "d:" + Encoder.date(instant);
        }
        return Json.write(plain);
    }

    private static String object(TreeMap<String, String> entries) {
        return entries.entrySet().stream()
                .map(entry -> Json.write(entry.getKey()) + ":" + entry.getValue())
                .collect(Collectors.joining(",", "{", "}"));
    }
}
