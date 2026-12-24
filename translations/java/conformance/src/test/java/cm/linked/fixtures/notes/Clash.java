package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Shape;

/** Has the name of a constraint that is generated for {@link Section#subsections()}. */
@LinkedShape(name = "Section.subsections.singleOwner", targetClass = NS + "Clash", discovered = false)
public interface Clash extends Shape {}
