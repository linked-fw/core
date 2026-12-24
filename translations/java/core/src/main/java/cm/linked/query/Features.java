package cm.linked.query;

import cm.linked.storage.QueryFeature;
import cm.linked.wire.Encoder;
import cm.linked.wire.SelectModel;
import cm.linked.wire.Term;
import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;

/** What a dataset must know to answer a query. */
final class Features {

    private Features() {}

    /** What a select needs, next to what every query of the kind does. */
    static Set<QueryFeature> of(SelectModel query, Set<QueryFeature> others) {
        return of(query, null, others);
    }

    /** What a grouped select needs, next to what every query of the kind does. */
    static Set<QueryFeature> of(SelectModel query, Term having, Set<QueryFeature> others) {
        Set<QueryFeature> features = EnumSet.noneOf(QueryFeature.class);
        features.addAll(others);
        for (String extreme : Encoder.extremes(query, having)) {
            features.add(extreme.equals("min") ? QueryFeature.MIN : QueryFeature.MAX);
        }
        return Collections.unmodifiableSet(features);
    }

    /** One more feature. */
    static Set<QueryFeature> with(QueryFeature feature, Set<QueryFeature> others) {
        Set<QueryFeature> features = EnumSet.of(feature);
        features.addAll(others);
        return Collections.unmodifiableSet(features);
    }
}
