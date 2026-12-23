package cm.linked.query;

import cm.linked.wire.SelectModel.Field;

/** An ordered list. It is read as a whole, so it can be selected and nothing else. */
public final class ListPath extends Selection.Item {

    final Route route;

    ListPath(Route route) {
        this.route = route;
    }

    @Override
    Field toField() {
        return new Field(route.selectable(), null, false, null, route.filter, null);
    }
}
