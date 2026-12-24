package cm.linked.wire;

import cm.linked.wire.MutationModel.Data;
import java.util.function.Function;

/**
 * Reads what a create writes, after it was checked: for code of the library that stores or prints it in another form.
 * It is here, and no public method of the query, because the module does not export what it gives.
 */
public final class CreatedData {

    private static volatile Function<Object, Data.Description> reader;

    private CreatedData() {}

    /** The class of creates calls this when it is loaded, so before there is one to read. */
    public static void readWith(Function<Object, Data.Description> read) {
        reader = read;
    }

    /** The data of a {@link cm.linked.query.Create}. */
    public static Data.Description of(Object create) {
        return reader.apply(create);
    }
}
