package cm.linked.query;

import cm.linked.storage.Dataset;
import cm.linked.storage.LinkedStorage;
import java.lang.System.Logger.Level;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/** Tells once for each place in the code that a read goes to more than one dataset. */
final class FanOut {

    private static final System.Logger LOG = System.getLogger(LinkedStorage.class.getName());
    private static final Set<String> TOLD = ConcurrentHashMap.newKeySet();

    private FanOut() {}

    /** Every dataset, for a read that names none, and a notice when there are several and no graph says which. There is at least one. */
    static List<Dataset> datasets(boolean graphsNamed, String what, String how) {
        List<Dataset> all = LinkedStorage.getDatasets();
        if (all.size() > 1 && !graphsNamed && LOG.isLoggable(Level.WARNING)) {
            notice(all.size(), what, how);
        }
        return all.isEmpty() ? List.of(LinkedStorage.getDatasetForShapeClass(null)) : all;
    }

    private static void notice(int count, String what, String how) {
        String place = StackWalker.getInstance(StackWalker.Option.RETAIN_CLASS_REFERENCE)
                .walk(frames -> frames.filter(frame -> !isOurs(frame.getDeclaringClass()))
                        .findFirst()
                        .map(StackWalker.StackFrame::toString)
                        .orElse(what));
        if (TOLD.add(place)) {
            LOG.log(
                    Level.WARNING,
                    what + " at " + place + " names no dataset, and LinkedStorage knows " + count + ": it " + how
                            + ". To use one of them, pass it to exec(dataset).");
        }
    }

    private static boolean isOurs(Class<?> type) {
        return type.getPackage() == FanOut.class.getPackage() || type.getName().startsWith("java.");
    }
}
