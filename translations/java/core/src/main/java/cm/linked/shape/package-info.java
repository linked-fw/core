/**
 * Declaring shapes: the annotations, and the metadata they turn into.
 *
 * <p>A shape is an interface that extends {@link cm.linked.shape.Shape} and carries {@link
 * cm.linked.shape.LinkedShape}; its methods are the properties. The annotation processor turns {@code Person} into the
 * query model {@code Person_}.
 */
@LinkedPackage(name = "@_linked/core")
package cm.linked.shape;
