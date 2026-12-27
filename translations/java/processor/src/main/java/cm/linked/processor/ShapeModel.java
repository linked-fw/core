package cm.linked.processor;

import cm.linked.shape.PackageInfo;
import cm.linked.shape.ShapeDefinition;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.lang.model.element.TypeElement;

/**
 * A shape, as it is declared.
 *
 * @param type the interface
 * @param parent the shape it extends; {@code null} for the root
 * @param packageInfo the linked package it belongs to
 * @param name its name in queries
 * @param options the options to define it with, as code
 * @param properties its own properties
 * @param definition the shape itself, checked by the core library
 */
record ShapeModel(
        TypeElement type,
        ShapeModel parent,
        PackageInfo packageInfo,
        String name,
        List<String> options,
        List<PropertyModel> properties,
        ShapeDefinition definition) {

    /** Every property by label, own ones first; an inherited one that is disallowed keeps its type. */
    Map<String, PropertyModel> allProperties() {
        Map<String, PropertyModel> all = new LinkedHashMap<>();
        for (PropertyModel property : properties) {
            all.put(property.label(), property);
        }
        if (parent != null) {
            parent.allProperties().forEach((label, inherited) -> {
                PropertyModel own = all.putIfAbsent(label, inherited);
                if (own != null && own.disallowed()) {
                    all.put(
                            label,
                            new PropertyModel(
                                    own.method(), own.member(), label, inherited.type(), null, inherited.doc()));
                }
            });
        }
        return all;
    }

    /** Whether nodes of this shape are records of graphs. */
    boolean isGraphRecord() {
        return type.getQualifiedName().contentEquals("cm.linked.graph.NamedGraph")
                || (parent != null && parent.isGraphRecord());
    }

    String qualifiedModelName() {
        return Source.modelName(type);
    }

    String modelName() {
        String name = qualifiedModelName();
        return name.substring(name.lastIndexOf('.') + 1);
    }
}
