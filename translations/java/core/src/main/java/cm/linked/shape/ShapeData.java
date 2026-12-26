package cm.linked.shape;

import cm.linked.Ref;
import cm.linked.query.NodeData;
import cm.linked.query.NodeValue;
import cm.linked.query.RdfList;
import cm.linked.shacl.NodeShape_;
import cm.linked.shacl.PathList_;
import cm.linked.shacl.PathNode_;
import cm.linked.shacl.PropertyShape_;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Describes a shape as a node of {@code NodeShape}, with a {@code PropertyShape} for each property. */
final class ShapeData {

    private ShapeData() {}

    /** The shape as it was declared. */
    static NodeShape_.Data declared(ShapeDefinition shape) {
        NodeShape_.Data data = NodeShape_.data();
        data = put(data, "targetClass", ref(shape.targetClass()));
        data = put(data, "description", shape.description());
        // The root extends nothing, and that a shape extends the root is not said.
        if (shape.parent() != null && shape.parent().parent() != null) {
            data = put(data, "extends", ref(shape.parent().id()));
        }
        data = put(data, "dependent", shape.dependent() ? true : null);
        data = put(data, "sharedTargetClass", shape.sharedTargetClass() ? true : null);
        data = put(data, "closed", shape.statedClosed());
        data = put(data, "ignoredProperties", refs(shape.ignoredProperties()));
        data = put(data, "name", shape.displayName());
        data = put(data, "targetSubjectsOf", refs(shape.targetSubjectsOf()));
        data = put(data, "deactivated", shape.statedDeactivated());
        data = put(data, "message", shape.message());
        data = put(data, "severity", ref(shape.severity()));
        data = put(data, "andShapes", list(shape.id() + ".and", refs(shape.andShapes())));
        data = put(data, "xoneShapes", list(shape.id() + ".xone", refs(shape.xoneShapes())));
        data = put(data, "notShape", ref(shape.notShape()));
        return data.set(
                "properties",
                shape.properties().stream().map(ShapeData::property).toList());
    }

    /** The shape with the constraints that follow from it: what a sync writes. */
    static NodeShape_.Data complete(ShapeDefinition shape) {
        List<NodeShape_.Data> generated =
                ownedOnce(shape).stream().map(ShapeData::singleOwner).toList();
        return put(declared(shape), "generatedShapes", generated);
    }

    private static PropertyShape_.Data property(PropertyDefinition property) {
        PropertyDefinition.Builder stated = property.stated();
        PropertyShape_.Data data = PropertyShape_.data().withId(property.id());
        data = put(data, "path", path(property.path().expanded()));
        data = put(data, "label", property.label());
        data = put(
                data,
                "nodeKind",
                property.nodeKind() == null ? null : ref(property.nodeKind().iri()));
        data = put(data, "datatype", ref(property.datatype()));
        data = put(data, "minCount", property.minCount());
        data = put(data, "maxCount", property.maxCount());
        data = put(data, "name", property.name());
        data = put(data, "description", property.description());
        data = put(data, "order", property.order());
        data = put(data, "group", ref(property.group()));
        data = put(data, "displayRank", property.displayRank());
        data = put(data, "displayHidden", stated.displayHidden);
        data = put(data, "class", ref(property.valueClass()));
        if (stated.in != null) {
            // Also when it is empty: a list without members is something to store.
            data = data.set("in", stated.in);
        }
        data = put(data, "equalsConstraint", ref(property.equalTo()));
        data = put(data, "disjoint", ref(property.disjoint()));
        data = put(data, "lessThan", ref(property.lessThan()));
        data = put(data, "lessThanOrEquals", ref(property.lessThanOrEquals()));
        data = put(data, "minInclusive", property.minInclusive());
        data = put(data, "maxInclusive", property.maxInclusive());
        data = put(data, "minExclusive", property.minExclusive());
        data = put(data, "maxExclusive", property.maxExclusive());
        data = put(data, "minLength", property.minLength());
        data = put(data, "maxLength", property.maxLength());
        data = put(data, "pattern", property.pattern());
        data = property.hasValue() == null ? data : data.set("hasValue", property.hasValue());
        data = property.defaultValue() == null ? data : data.set("defaultValue", property.defaultValue());
        data = put(
                data,
                "valueShape",
                property.valueShape() == null ? null : ref(property.valueShape().id()));
        data = put(data, "contains", property.contains() ? true : null);
        data = put(data, "flags", flags(property));
        if (property.languageIn() != null) {
            data = data.set(
                    "languageIn",
                    RdfList.at(
                            property.id() + ".languageIn", property.languageIn().toArray()));
        }
        data = put(data, "uniqueLang", stated.uniqueLang);
        data = put(data, "qualifiedMinCount", property.qualifiedMinCount());
        data = put(data, "deactivated", stated.deactivated);
        data = put(data, "message", property.message());
        data = put(data, "severity", ref(property.severity()));
        return put(data, "properties", refs(property.valueProperties()));
    }

    /** The flags that SHACL has a meaning for: those that are stated, or else those of the pattern. */
    private static String flags(PropertyDefinition property) {
        if (property.flags() != null && !property.flags().isEmpty() || property.patternFlags() == null) {
            return property.flags();
        }
        return Stream.of("i", "m", "s")
                .filter(property.patternFlags()::contains)
                .collect(Collectors.joining());
    }

    /** The IRIs of the constraints that a sync writes with a shape. */
    static List<String> generatedIris(ShapeDefinition shape) {
        return ownedOnce(shape).stream().map(ShapeData::singleOwnerIri).toList();
    }

    /** The properties whose values may have one owner, where SHACL can say so. */
    private static List<PropertyDefinition> ownedOnce(ShapeDefinition shape) {
        return shape.properties().stream()
                .filter(property -> shape.targetClass() != null
                        && property.contains()
                        && property.path() instanceof PathExpression.Step)
                .toList();
    }

    private static String singleOwnerIri(PropertyDefinition property) {
        return property.id() + ".singleOwner";
    }

    /** Says that no two nodes of the shape own the same value. */
    private static NodeShape_.Data singleOwner(PropertyDefinition property) {
        Ref predicate = Ref.of(((PathExpression.Step) property.path().expanded()).iri());
        String iri = singleOwnerIri(property);
        PropertyShape_.Data owners = PropertyShape_.data()
                .withId(iri + ".owners")
                .label("owners")
                .path(PathNode_.data().inversePath(predicate))
                .qualifiedValueShape(NodeShape_.data()
                        .valueClass(ref(property.declaringShape().targetClass())))
                .qualifiedMaxCount(1);
        return NodeShape_.data()
                .withId(iri)
                .generated(true)
                .targetObjectsOf(predicate)
                .set("properties", List.of(owners));
    }

    private static NodeValue path(PathExpression path) {
        if (path instanceof PathExpression.Step step) {
            return Ref.of(step.iri());
        } else if (path instanceof PathExpression.Sequence sequence) {
            return cells(sequence.steps());
        } else if (path instanceof PathExpression.Alternative alternative) {
            return PathNode_.data().set("alternativePath", cells(alternative.branches()));
        } else if (path instanceof PathExpression.Inverse inverse) {
            return PathNode_.data().set("inversePath", path(inverse.path()));
        } else if (path instanceof PathExpression.ZeroOrMore repeated) {
            return PathNode_.data().set("zeroOrMorePath", path(repeated.path()));
        } else if (path instanceof PathExpression.OneOrMore repeated) {
            return PathNode_.data().set("oneOrMorePath", path(repeated.path()));
        } else if (path instanceof PathExpression.ZeroOrOne optional) {
            return PathNode_.data().set("zeroOrOnePath", path(optional.path()));
        }
        throw new UnsupportedOperationException(
                "SHACL has no form for the path " + path + ", so a shape with it cannot be stored or printed. Name the "
                        + "properties you do mean, as in ex:a|ex:b.");
    }

    private static NodeValue cells(List<PathExpression> paths) {
        NodeValue list = RdfList.NIL;
        for (int i = paths.size() - 1; i >= 0; i--) {
            list = PathList_.data().set("first", path(paths.get(i))).set("rest", list);
        }
        return list;
    }

    private static NodeValue list(String base, List<Ref> members) {
        return members.isEmpty() ? null : RdfList.at(base, members.toArray());
    }

    private static <D extends NodeData<D>> D put(D data, String label, Object value) {
        boolean nothing = value == null || value.equals("") || value instanceof List<?> list && list.isEmpty();
        return nothing ? data : data.set(label, value);
    }

    private static Ref ref(String iri) {
        return iri == null || iri.isEmpty() ? null : Ref.of(iri);
    }

    private static List<Ref> refs(List<String> iris) {
        List<Ref> refs = new ArrayList<>();
        iris.forEach(iri -> refs.add(Ref.of(iri)));
        return refs;
    }
}
