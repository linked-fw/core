package cm.linked.fixtures.people;

import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

@LinkedShape(targetClass = "https://example.org/types/Metric")
public interface Metric extends Shape {

    @LiteralProperty(path = "https://example.org/props/metricScore")
    BigDecimal score();

    @LiteralProperty(path = "https://example.org/props/metricRating")
    Double rating();

    @LiteralProperty(path = "https://example.org/props/metricViews", datatype = Xsd.long_)
    Long views();

    @LiteralProperty(path = "https://example.org/props/metricCount")
    Integer count();

    @LiteralProperty(path = "https://example.org/props/metricJoinedOn")
    LocalDate joinedOn();

    @LiteralProperty(path = "https://example.org/props/metricScores")
    Set<BigDecimal> scores();
}
