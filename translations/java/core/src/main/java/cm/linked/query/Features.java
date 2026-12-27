package cm.linked.query;

import cm.linked.storage.QueryFeature;
import cm.linked.wire.Calls;
import cm.linked.wire.Encoder;
import cm.linked.wire.MutationModel;
import cm.linked.wire.SelectModel;
import cm.linked.wire.Term;
import java.util.Collection;
import java.util.Collections;
import java.util.LinkedHashSet;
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
        Set<QueryFeature> features = named(Encoder.extremes(query, having));
        Encoder.sharedName(query).ifPresent(name -> features.add(QueryFeature.SHARED_NODES));
        features.addAll(named(Calls.in(query, having)));
        return with(features, others);
    }

    /** What a count or an ask needs, next to what every query of the kind does. */
    static Set<QueryFeature> ofNodes(SelectModel query, Set<QueryFeature> others) {
        Set<QueryFeature> features = named(Encoder.extremes(query, null));
        features.addAll(named(Calls.inNodes(query)));
        return with(features, others);
    }

    /** What a write needs, next to what every query of the kind does. */
    static Set<QueryFeature> of(MutationModel mutation, Set<QueryFeature> others) {
        Set<QueryFeature> features = named(Calls.in(mutation));
        if (mutation.shape() == null) {
            features.add(QueryFeature.SHAPELESS_DELETE);
        }
        return with(features, others);
    }

    /** One more feature. */
    static Set<QueryFeature> with(QueryFeature feature, Set<QueryFeature> others) {
        return with(new LinkedHashSet<>(Set.of(feature)), others);
    }

    private static Set<QueryFeature> named(Collection<String> names) {
        Set<QueryFeature> features = new LinkedHashSet<>();
        names.forEach(name -> features.add(new QueryFeature(name)));
        return features;
    }

    private static Set<QueryFeature> with(Set<QueryFeature> features, Set<QueryFeature> others) {
        features.addAll(others);
        return Collections.unmodifiableSet(features);
    }
}
