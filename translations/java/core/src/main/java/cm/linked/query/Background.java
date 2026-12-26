package cm.linked.query;

import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

/**
 * The threads that wait for a dataset that has no way of its own to answer later. They are daemons, so they do not keep an
 * application running, and get nothing from the {@code InheritableThreadLocal}s of the thread that happened to need one
 * first: what those hold belongs to one user.
 */
final class Background {

    /** How many queries wait at the same time. The others stand in line. */
    private static final int MOST = 64;

    private static final AtomicLong COUNT = new AtomicLong();

    static final ThreadPoolExecutor THREADS =
            new ThreadPoolExecutor(MOST, MOST, 30, TimeUnit.SECONDS, new LinkedBlockingQueue<>(), task -> {
                Thread thread = new Thread(null, task, "linked-query-" + COUNT.incrementAndGet(), 0, false);
                thread.setDaemon(true);
                return thread;
            });

    static {
        THREADS.allowCoreThreadTimeOut(true);
    }

    private Background() {}
}
