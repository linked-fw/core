package cm.linked.fixtures.notes;

import static cm.linked.fixtures.notes.Field.NS;

import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;

/** One property for each kind of Java type, whose datatype follows from it. */
@LinkedShape(targetClass = NS + "NativeTypes")
public interface NativeTypes extends Shape {

    @LiteralProperty(path = NS + "whole")
    Integer whole();

    @LiteralProperty(path = NS + "wholes")
    Set<Long> wholes();

    @LiteralProperty(path = NS + "binary")
    Float binary();

    @LiteralProperty(path = NS + "exact")
    BigDecimal exact();

    @LiteralProperty(path = NS + "flag")
    Boolean flag();

    @LiteralProperty(path = NS + "day")
    LocalDate day();

    @LiteralProperty(path = NS + "moment")
    Instant moment();

    @LiteralProperty(path = NS + "text")
    String text();

    @LiteralProperty(path = NS + "named", datatype = Xsd.long_)
    Long named();
}
