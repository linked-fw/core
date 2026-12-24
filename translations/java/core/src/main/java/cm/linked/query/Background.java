package cm.linked.query;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;

/** The threads that wait for answers. They are daemons, so they do not keep an application running. */
final class Background {

    private static final AtomicLong COUNT = new AtomicLong();

    static final ExecutorService THREADS = Executors.newCachedThreadPool(task -> {
        Thread thread = new Thread(task, "linked-query-" + COUNT.incrementAndGet());
        thread.setDaemon(true);
        return thread;
    });

    private Background() {}
}
