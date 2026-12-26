package cm.linked.storage;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.conformance.TestServer;
import cm.linked.fixtures.FakeDataset;
import cm.linked.fixtures.people.Person_;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import org.junit.jupiter.api.Test;

/** The datasets that are made from a file. */
class DatasetsConfigTest {

    private static final Map<String, String> VARIABLES = Map.of("DATA_TOKEN", "s3cret-t0ken");

    private static DatasetsConfig config(String entry) {
        return DatasetsConfig.parse("{\"datasets\":{\"main\":" + entry + "}}", VARIABLES);
    }

    private static DatasetsConfig remote(String settings) {
        return config("{\"store\":\"" + DatasetsConfig.REMOTE_DATASET + "\",\"config\":" + settings + "}");
    }

    private static String refused(DatasetsConfig config) {
        String said =
                assertThrows(IllegalArgumentException.class, config::loadStores).getMessage();
        assertTrue(said.contains("\"main\""), said);
        assertFalse(said.contains("s3cret"), said);
        return said;
    }

    @Test
    void makesARemoteDataset() {
        try (TestServer server = TestServer.answering(200, "[]")) {
            DatasetsConfig config = remote("{\"url\":\"" + server.url() + "/\",\"token\":\"${DATA_TOKEN}\"}");
            Dataset main = config.loadStores().get("main");
            assertEquals(
                    server.url(), assertInstanceOf(RemoteDataset.class, main).url());
            Person_.select().exec(main);
            assertEquals("Bearer s3cret-t0ken", server.requests.get(0).headers().get("authorization"));
            assertFalse(config.toString().contains("s3cret"));
            assertFalse(config.datasets().toString().contains("s3cret"));
        }
    }

    @Test
    void makesAStoreOfTheApplication() {
        FakeDataset own = FakeDataset.answering("[]");
        List<Object> given = new ArrayList<>();
        Map<String, Dataset> stores = config("{\"store\":\"acme/Archive\",\"config\":{\"path\":\"./archive\"}}")
                .loadStores(Map.of("acme/Archive", settings -> {
                    given.add(settings.get("path"));
                    return own;
                }));
        assertSame(own, stores.get("main"));
        assertEquals(List.of("./archive"), given);
    }

    @Test
    void saysWhichDatasetCannotBeMade() {
        assertTrue(refused(config("{\"store\":\"java.lang.String\"}")).contains("java.lang.String"));
        assertTrue(refused(remote("{}")).contains("needs a url"));
        assertTrue(refused(remote("{\"url\":1}")).contains("\"url\" in its config is no text"));
        assertTrue(refused(remote("{\"url\":\"ftp://a.example\"}")).contains("https://"));
        assertTrue(refused(remote("{\"url\":\"https://a.example\",\"token\":\"${DATA_TOKEN} x\"}"))
                .contains("token"));
        assertTrue(refused(remote("{\"url\":\"https://a.example\",\"forwardUserToken\":true}"))
                .contains("headers"));
    }

    @Test
    void warnsOfWhatNothingReads() {
        List<String> warnings =
                warnings(() -> config("{\"store\":\"own\",\"graphs\":{},\"config\":{\"shapeGraph\":\"default\"}}")
                        .loadStores(Map.of("own", settings -> FakeDataset.answering("[]"))));
        assertEquals(2, warnings.size(), warnings::toString);
    }

    @Test
    void warnsOfAQueryBesideItsTransaction() {
        FakeDataset dataset = FakeDataset.answering("{\"deleted\":[{\"id\":\"urn:p1\"}],\"count\":1}");
        LinkedStorage.setDefaultDataset(dataset.supporting());
        try {
            List<String> warnings = warnings(() -> LinkedStorage.transaction(tx -> {
                Person_.delete("urn:p1").exec(tx);
                Person_.delete("urn:p1").exec();
                Person_.delete("urn:p1").execAsync().join();
                Person_.delete("urn:p1").exec(dataset);
            }));
            assertEquals(
                    2, warnings.stream().filter(one -> one.contains("exec(tx)")).count(), warnings::toString);
            assertFalse(LinkedStorage.isInTransaction());
            assertEquals(List.of(), warnings(() -> Person_.delete("urn:p1").exec()));
        } finally {
            LinkedStorage.setDefaultDataset(null);
        }
    }

    @Test
    void warnsOfATransactionInsideAnother() {
        LinkedStorage.setDefaultDataset(FakeDataset.answering("null"));
        try {
            List<String> warnings =
                    warnings(() -> LinkedStorage.transaction(tx -> LinkedStorage.transaction(inner -> {})));
            assertEquals(1, warnings.size(), warnings::toString);
            assertTrue(warnings.get(0).contains("not part of the one around it"), warnings::toString);
        } finally {
            LinkedStorage.setDefaultDataset(null);
        }
    }

    private static List<String> warnings(Runnable code) {
        List<String> warnings = Collections.synchronizedList(new ArrayList<>());
        Handler log = new Handler() {
            @Override
            public void publish(LogRecord record) {
                warnings.add(record.getMessage());
            }

            @Override
            public void flush() {}

            @Override
            public void close() {}
        };
        Logger logger = Logger.getLogger(LinkedStorage.class.getName());
        logger.addHandler(log);
        try {
            code.run();
        } finally {
            logger.removeHandler(log);
        }
        return warnings;
    }
}
