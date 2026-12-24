package cm.linked.wire;

import java.util.function.Supplier;

/** Guards what calls itself for each level of a query: that can be nested without a limit, and the stack cannot. */
public final class Depth {

    private Depth() {}

    /**
     * The result of the work.
     *
     * @throws IllegalArgumentException when a query is nested too deeply for it
     */
    public static <T> T guard(Supplier<T> work) {
        try {
            return work.get();
        } catch (StackOverflowError deep) {
            throw new IllegalArgumentException(
                    "This is nested too deeply. To compare with many values, use in(…); to set many, a list.", deep);
        }
    }
}
