package cm.linked.query;

/** A row that is given as the interface of its shape. Generated models implement it; {@link Row#of} gives the row. */
public interface RowView {

    /** The row. */
    Row $row();
}
