package cm.linked.query;

import cm.linked.graph.GraphContent;
import cm.linked.graph.GraphPatch;
import cm.linked.ontology.Graphs;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Json;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** A query on a graph as a whole; what is {@code null} is left out. */
record GraphModel(
        String kind,
        String graph,
        ShapeDefinition record,
        Map<String, Object> fields,
        GraphContent content,
        GraphPatch patch,
        String contentHash) {

    static GraphModel of(String kind, String graph, ShapeDefinition record) {
        Checks.absoluteIri(graph, "A graph name");
        if (Graphs.isReadOnly(graph)) {
            throw new IllegalArgumentException("The graph <" + graph + "> can be read, but not written.");
        }
        return new GraphModel(kind, graph, record, null, null, null, null);
    }

    GraphModel withRecord(NodeData<?> data) {
        return new GraphModel(kind, graph, record, recordOf(data), content, patch, contentHash);
    }

    GraphModel withContent(String newKind, GraphContent value) {
        return new GraphModel(newKind, graph, record, fields, Checks.given(value, "The content"), null, null);
    }

    GraphModel withPatch(GraphPatch value) {
        return new GraphModel(kind, graph, record, fields, null, Checks.given(value, "The patch"), null);
    }

    GraphModel withContentHash(String value) {
        return new GraphModel(kind, graph, record, fields, content, patch, value);
    }

    String toJson() {
        Map<String, Object> json = new LinkedHashMap<>();
        json.put("kind", kind);
        json.put("graph", graph);
        json.put("recordClass", record.targetClass());
        if (fields != null) {
            json.put("record", fields);
        }
        if (content != null) {
            json.put("content", json(content));
        }
        if (patch != null) {
            Map<String, Object> parts = new LinkedHashMap<>();
            patch.parts()
                    .forEach(part -> parts.put(part.action().name().toLowerCase(Locale.ROOT), json(part.content())));
            json.put("patch", parts);
        }
        if (contentHash != null && !contentHash.isEmpty()) {
            json.put("contentHash", contentHash);
        }
        return Json.write(json);
    }

    private static Map<String, Object> json(GraphContent content) {
        Map<String, Object> json = new LinkedHashMap<>();
        if (content.textFirst()) {
            json.put("text", content.text());
        }
        json.put("mediaType", content.mediaType());
        json.put("text", content.text());
        return json;
    }

    private static Map<String, Object> recordOf(NodeData<?> data) {
        DataTerms.partial(data);
        Map<String, Object> record = new LinkedHashMap<>();
        data.state().values.forEach((label, value) -> record.put(label, recordValue(label, value)));
        return record;
    }

    private static Object recordValue(String label, Object value) {
        if (value == null || value == NodeData.Unset.INSTANCE) {
            return null;
        } else if (value instanceof String || value instanceof Boolean) {
            return value;
        } else if (value instanceof cm.linked.Ref ref) {
            return Map.of("id", ref.id());
        } else if (value instanceof NodeData.Many many) {
            List<Object> values =
                    many.values().stream().map(one -> recordValue(label, one)).toList();
            return values;
        }
        throw new IllegalArgumentException(
                "'" + label + "' of a graph takes strings, booleans and references to nodes; "
                        + "the record is written as it is, so nothing can be computed or described in it.");
    }
}
