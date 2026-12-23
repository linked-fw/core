package cm.linked.query;

/**
 * A selection on a shape that others can include: a {@link FieldSet}, or a {@link Select} of which only the selected
 * fields count. A component that shows a person keeps one, and whoever shows the component preloads it.
 */
public interface Fragment {

    /** The selected fields on their own. */
    FieldSet toFieldSet();
}
