package cm.linked.fixtures.people;

import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

@LinkedShape(targetClass = "https://example.org/types/Metric")
public interface Metric extends Shape {

    @Property(path = "https://example.org/props/metricScore")
    BigDecimal score();

    @Property(path = "https://example.org/props/metricRating")
    Double rating();

    @Property(path = "https://example.org/props/metricViews")
    Long views();

    @Property(path = "https://example.org/props/metricCount")
    Integer count();

    @Property(path = "https://example.org/props/metricJoinedOn")
    LocalDate joinedOn();

    @Property(path = "https://example.org/props/metricScores")
    Set<BigDecimal> scores();
}
