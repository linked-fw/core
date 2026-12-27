package cm.linked.storage;

/**
 * An exception that says whether a write may have been carried out although it failed. A write, a commit and {@link
 * LinkedStorage#transaction} throw one when that is so:
 *
 * <pre>{@code
 * try {
 *     query.exec();
 * } catch (RuntimeException e) {
 *     if (e instanceof WriteFailure failure && failure.mayHaveBeenDone()) {
 *         // Read it back before you do it again.
 *     }
 * }
 * }</pre>
 *
 * <p>A dataset of your own can throw one as well, which a {@link Transaction} then understands.
 */
public interface WriteFailure {

    /** Whether what was asked may have been done all the same. Read it back before you repeat it. */
    boolean mayHaveBeenDone();
}
