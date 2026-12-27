package cm.linked.storage;

import cm.linked.wire.JsonReader;
import java.lang.System.Logger.Level;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The datasets of an application from a file, {@code linked.backend.datasets.json}: what changes per deployment, such as
 * urls and tokens. Which shapes are kept where stays in code.
 *
 * <pre>{@code
 * {"datasets": {
 *     "main": {
 *         "store": "@_linked/server/shapes/quadstores/RemoteDataset",
 *         "config": {"url": "${DATA_URL:-http://localhost:4000}", "token": "${DATA_TOKEN}"}
 *     }
 * }}
 * }</pre>
 *
 * <pre>{@code
 * Map<String, Dataset> stores = DatasetsConfig.parse(Files.readString(file), System.getenv()).loadStores();
 * LinkedStorage.setDefaultDataset(stores.get("main"));
 * }</pre>
 *
 * <p>In every text but a key, <code>${NAME}</code> stands for a variable, and <code>${NAME:-default}</code> gives what
 * to use when it is not set or empty. A key that starts with {@code _} is a comment, with all below it.
 */
public final class DatasetsConfig {

    /** The name in a file for a {@link RemoteDataset}. It is the module that the TypeScript library loads for it. */
    public static final String REMOTE_DATASET = "@_linked/server/shapes/quadstores/RemoteDataset";

    private static final Pattern VARIABLE = Pattern.compile("\\$\\{([A-Z0-9_]+)(?::-([^}]*))?\\}");

    private final Map<String, Object> sections;
    private final Map<String, Entry> datasets;

    private DatasetsConfig(Map<String, Object> sections) {
        if (!(sections.get("datasets") instanceof Map<?, ?> given)) {
            throw new IllegalArgumentException(
                    "The file of the datasets needs \"datasets\": an object with a dataset for each name.");
        }
        Map<String, Entry> entries = new LinkedHashMap<>();
        Map<String, Object> checked = new LinkedHashMap<>();
        given.forEach((key, value) -> {
            Entry entry = Entry.of((String) key, value);
            entries.put(entry.name(), entry);
            checked.put(entry.name(), entry.values);
        });
        Map<String, Object> all = new LinkedHashMap<>(sections);
        all.put("datasets", Collections.unmodifiableMap(checked));
        this.sections = Collections.unmodifiableMap(all);
        this.datasets = Collections.unmodifiableMap(entries);
    }

    /**
     * Reads the text of a file.
     *
     * @param json the text
     * @param variables what the names in it stand for: {@link System#getenv()}
     * @throws IllegalArgumentException when it is not such a file, or a variable is missing; the message names the entry
     *     or the variable
     */
    public static DatasetsConfig parse(String json, Map<String, String> variables) {
        if (!(JsonReader.read(json) instanceof Map<?, ?> file)) {
            throw new IllegalArgumentException("The file of the datasets is an object, with \"datasets\" in it.");
        }
        return new DatasetsConfig(object(file, Objects.requireNonNull(variables, "The variables must not be null.")));
    }

    private static Map<String, Object> object(Map<?, ?> given, Map<String, String> variables) {
        Map<String, Object> read = new LinkedHashMap<>();
        given.forEach((key, value) -> {
            String name = (String) key;
            if (!name.startsWith("_")) {
                read.put(name, value(value, variables));
            }
        });
        return Collections.unmodifiableMap(read);
    }

    private static Object value(Object value, Map<String, String> variables) {
        if (value instanceof String text) {
            return VARIABLE.matcher(text).replaceAll(found -> Matcher.quoteReplacement(variable(found, variables)));
        } else if (value instanceof Map<?, ?> object) {
            return object(object, variables);
        } else if (value instanceof List<?> list) {
            List<Object> read = new ArrayList<>();
            list.forEach(one -> read.add(value(one, variables)));
            return Collections.unmodifiableList(read);
        }
        return value;
    }

    private static String variable(java.util.regex.MatchResult found, Map<String, String> variables) {
        String value = variables.get(found.group(1));
        if (value != null && !value.isEmpty()) {
            return value;
        } else if (found.group(2) != null) {
            return found.group(2);
        }
        throw new IllegalArgumentException("The file of the datasets needs the variable " + found.group(1)
                + ", which is not set. Set it, or give a default: ${" + found.group(1) + ":-…}.");
    }

    /** The datasets by name, in the order of the file. */
    public Map<String, Entry> datasets() {
        return datasets;
    }

    /** All of the file, also the sections that are not about datasets, with its variables filled in. */
    public Map<String, Object> toMap() {
        return sections;
    }

    /**
     * Makes the datasets. The only kind of store is {@link #REMOTE_DATASET}.
     *
     * @throws IllegalArgumentException when a store cannot be made; the message names the entry
     */
    public Map<String, Dataset> loadStores() {
        return loadStores(Map.of());
    }

    /**
     * Makes the datasets, also with stores of the application. A store is known by a name of your choice and made from
     * the {@code config} of its entry:
     *
     * <pre>{@code
     * config.loadStores(Map.of("acme/ArchiveStore", entry -> new ArchiveStore((String) entry.get("path"))));
     * }</pre>
     *
     * <p>No class is loaded by the name in the file, as whoever writes the file could then run code.
     *
     * @throws IllegalArgumentException when a store is not known or cannot be made; the message names the entry
     */
    public Map<String, Dataset> loadStores(Map<String, Function<Map<String, Object>, Dataset>> stores) {
        Map<String, Dataset> made = new LinkedHashMap<>();
        for (Entry entry : datasets.values()) {
            Function<Map<String, Object>, Dataset> maker = stores.get(entry.store());
            if (maker == null && entry.store().equals(REMOTE_DATASET)) {
                maker = DatasetsConfig::remoteDataset;
            }
            if (maker == null) {
                throw new IllegalArgumentException("The dataset \"" + entry.name() + "\" needs the store \""
                        + entry.store() + "\", which is not known here. Give it to loadStores(…).");
            }
            Dataset dataset;
            try {
                dataset = maker.apply(entry.config());
            } catch (RuntimeException e) {
                throw new IllegalArgumentException(
                        "The dataset \"" + entry.name() + "\" (" + entry.store() + ") cannot be made: "
                                + e.getMessage(),
                        e);
            }
            made.put(
                    entry.name(),
                    Objects.requireNonNull(dataset, "The store of \"" + entry.name() + "\" gave no dataset."));
            entry.warn();
        }
        return Collections.unmodifiableMap(made);
    }

    private static Dataset remoteDataset(Map<String, Object> config) {
        String url = text(config, "url");
        if (url == null || url.isBlank()) {
            throw new IllegalArgumentException("its config needs a url.");
        }
        Object forward = config.get("forwardUserToken");
        if (forward != null && !Boolean.FALSE.equals(forward)) {
            throw new IllegalArgumentException(
                    "forwardUserToken needs code that knows the user. Give a store of your own "
                            + "to loadStores(…) that uses RemoteDataset.builder(url).headers(…).");
        }
        return new RemoteDataset(url, text(config, "token"));
    }

    private static String text(Map<String, Object> config, String key) {
        Object value = config.get(key);
        if (value != null && !(value instanceof String)) {
            throw new IllegalArgumentException("\"" + key + "\" in its config is no text.");
        }
        return (String) value;
    }

    /** The names of the datasets. What is configured can be secret, and is not shown. */
    @Override
    public String toString() {
        return "DatasetsConfig(" + String.join(", ", datasets.keySet()) + ")";
    }

    /** One dataset of the file. */
    public static final class Entry {

        /** What the whole file or the code decides, for every store. */
        private static final Set<String> ELSEWHERE = Set.of("ontologyGraph", "shapeGraph");

        private final String name;
        private final String store;
        private final Map<String, Object> config;
        private final Map<String, Object> values;

        private Entry(String name, String store, Map<String, Object> config, Map<String, Object> values) {
            this.name = name;
            this.store = store;
            this.config = config;
            this.values = values;
        }

        @SuppressWarnings("unchecked")
        private static Entry of(String name, Object value) {
            if (!(value instanceof Map<?, ?> given)) {
                throw wrong(name, "is no object");
            }
            Map<String, Object> values = new LinkedHashMap<>((Map<String, Object>) given);
            if (!(values.get("store") instanceof String store) || store.isEmpty()) {
                throw wrong(name, "needs a \"store\": the name of its kind of dataset");
            }
            values.putIfAbsent("config", Map.of());
            if (!(values.get("config") instanceof Map<?, ?> config)) {
                throw wrong(name, "has a \"config\" that is no object");
            }
            return new Entry(name, store, (Map<String, Object>) config, Collections.unmodifiableMap(values));
        }

        private static IllegalArgumentException wrong(String name, String problem) {
            return new IllegalArgumentException("In the file of the datasets, \"" + name + "\" " + problem + ".");
        }

        /** Tells of settings that nothing reads here. */
        private void warn() {
            if (values.containsKey("graphs")) {
                LinkedStorage.LOG.log(
                        Level.WARNING,
                        "The dataset \"" + name
                                + "\" has \"graphs\", which is not read: which shapes are kept where is "
                                + "said in code, with LinkedStorage.setDatasetForShapes(…).");
            }
            ELSEWHERE.stream()
                    .filter(config::containsKey)
                    .sorted()
                    .forEach(key -> LinkedStorage.LOG.log(
                            Level.WARNING,
                            "The dataset \"" + name + "\" has \"" + key
                                    + "\" in its config, which no store reads: it is one "
                                    + "setting for all of them."));
        }

        /** The name of the dataset. */
        public String name() {
            return name;
        }

        /** The name of the kind of dataset. */
        public String store() {
            return store;
        }

        /** The settings for it; empty when the file has none. They can be secret. */
        public Map<String, Object> config() {
            return config;
        }

        /** The names, without what is configured. */
        @Override
        public String toString() {
            return name + " (" + store + ")";
        }
    }
}
