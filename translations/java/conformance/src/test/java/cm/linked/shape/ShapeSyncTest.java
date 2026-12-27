package cm.linked.shape;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Prefix;
import cm.linked.UnknownPrefixException;
import cm.linked.fixtures.FakeDataset;
import cm.linked.shape.ShapeSync.OrphanScope;
import cm.linked.shape.ShapeSync.Task;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import org.junit.jupiter.api.Test;

/** What the cases of the contract do not say about storing and printing shapes. */
class ShapeSyncTest {

    private static ShapeDefinition shape(PackageInfo pack, String name, String description, String type) {
        return ShapeDefinition.builder(pack, name)
                .parent(Shape_.SHAPE.definition())
                .description(description)
                .declaredBy(type)
                .build();
    }

    private static final PackageInfo ACME = new PackageInfo("@acme/sync");
    private static final ShapeDefinition BOX = shape(ACME, "Box", "A box", "com.acme.Box");
    private static final ShapeDefinition OTHER_BOX = shape(ACME, "Box", "Boxing", "com.acme.sport.Box");

    /** Answers every read with the same rows. */
    private static FakeDataset store(String rows) {
        return new FakeDataset(json -> json.contains("\"op\"") ? "{}" : rows);
    }

    private static void namesBoth(Runnable action) {
        String message = assertThrows(IllegalStateException.class, action::run).getMessage();
        assertTrue(message.contains("com.acme.Box") && message.contains("com.acme.sport.Box"), message);
    }

    @Test
    void refusesTwoShapesWithOneIri() {
        ShapeRegistry registry = new ShapeRegistry().register(BOX, BOX);
        assertEquals(1, registry.inPackage("@acme/sync").size());
        namesBoth(() -> registry.register(OTHER_BOX));
        namesBoth(() -> ShapeSync.to(store(null), registry).one(OTHER_BOX));
        namesBoth(() -> new ShapeTurtle().write(BOX, OTHER_BOX));
        namesBoth(() -> new ShapeTurtle().writeSingleOwnerConstraints(OTHER_BOX, BOX));
    }

    @Test
    void refusesToDeleteAllShapesWhenItKnowsNone() {
        FakeDataset store = store("[{\"id\":\"https://acme.example/shape/x/Gone\"}]");
        ShapeSync nothing = ShapeSync.to(store, new ShapeRegistry());
        assertEquals(13, nothing.all().size());
        assertEquals(13, nothing.orphans(OrphanScope.OWNED_NAMESPACES).all().size());
        store.sent.clear();
        ShapeSync sync = nothing.orphans(OrphanScope.ALL);
        String message = assertThrows(IllegalStateException.class, sync::all).getMessage();
        assertTrue(message.contains("annotation processor"), message);
        assertThrows(IllegalStateException.class, () -> sync.forced().all());
        assertEquals(List.of(), store.sent);
    }

    /** The delete goes first, so nothing may be sent when the create cannot follow. */
    @Test
    void keepsTheStoredShapeWhenTheNewOneCannotBeWritten() {
        ShapeDefinition broken = ShapeDefinition.builder(ACME, "Broken")
                .parent(Shape_.SHAPE.definition())
                .property(PropertyDefinition.literal("a")
                        .path("https://acme.example/a")
                        .order(1.5))
                .build();
        FakeDataset store = store("[]");
        ShapeSync sync = ShapeSync.to(store, new ShapeRegistry().register(broken));
        List<Task> all = sync.all();
        for (Task task : List.of(sync.one(broken.id()), sync.forced().one(broken.id()), all.get(all.size() - 1))) {
            String message =
                    assertThrows(IllegalArgumentException.class, task::run).getMessage();
            assertTrue(message.contains(broken.id()) && message.contains("order"), message);
        }
        assertEquals(2, store.sent.size(), store.sent::toString);
        assertTrue(store.sent.stream().noneMatch(query -> query.contains("\"op\"")), store.sent::toString);
    }

    /** What is between angle brackets is an IRI, even one that starts like a prefixed name. */
    @Test
    void writesOutThePrefixesOfPaths() {
        Prefix.add("sync", "https://acme.example/");
        String turtle = new ShapeTurtle().write(prefixed("sync:a/^(sync:b|<sync:c>)"));
        assertTrue(turtle.contains("<https://acme.example/a>"), turtle);
        assertTrue(turtle.contains("<https://acme.example/b>"), turtle);
        assertTrue(turtle.contains("<sync:c>"), turtle);
        assertThrows(UnknownPrefixException.class, () -> ShapeHash.of(prefixed("unknown:a")));
        assertThrows(UnknownPrefixException.class, () -> new ShapeTurtle().write(prefixed("unknown:a")));
    }

    private static ShapeDefinition prefixed(String path) {
        return ShapeDefinition.builder(ACME, "Prefixed")
                .parent(Shape_.SHAPE.definition())
                .property(PropertyDefinition.literal("a").path(path))
                .build();
    }

    @Test
    void runsTasksSideBySide() {
        FakeDataset store = store("[]");
        List<Task> tasks =
                ShapeSync.to(store, new ShapeRegistry().register(BOX)).all();
        CompletableFuture.allOf(tasks.stream().map(CompletableFuture::runAsync).toArray(CompletableFuture[]::new))
                .join();
        assertEquals(14, tasks.size());
        assertEquals(BOX.id(), tasks.get(13).shape());
        assertEquals(1 + 2 * 14, store.sent.size());
    }

    @Test
    void saysSoWhenTheAnswerIsNoJson() {
        ShapeSync sync = ShapeSync.to(store("<html>"), new ShapeRegistry().register(BOX));
        String message = assertThrows(IllegalArgumentException.class, sync::all).getMessage();
        assertTrue(message.contains("no JSON"), message);
    }

    @Test
    void changesTheHashWithTheShape() {
        assertNotEquals(ShapeHash.of(BOX), ShapeHash.of(OTHER_BOX));
    }

    /** An empty text says nothing, except as a value. */
    @Test
    void hashesNoEmptyTextsOfAShapeBuiltByHand() {
        PropertyDefinition.Builder code = PropertyDefinition.literal("code").path("https://acme.example/code");
        ShapeDefinition plain =
                ShapeDefinition.builder(ACME, "Card").property(code).build();
        PropertyDefinition.Builder empty = PropertyDefinition.literal("code")
                .path("https://acme.example/code")
                .name("")
                .description("")
                .flags("");
        ShapeDefinition same = ShapeDefinition.builder(ACME, "Card")
                .description("")
                .displayName("")
                .property(empty)
                .build();
        assertEquals(ShapeHash.of(plain), ShapeHash.of(same));
        assertEquals(new ShapeTurtle().write(plain), new ShapeTurtle().write(same));
        ShapeDefinition other = ShapeDefinition.builder(ACME, "Card")
                .property(PropertyDefinition.literal("code")
                        .path("https://acme.example/code")
                        .defaultValue(""))
                .build();
        assertNotEquals(ShapeHash.of(plain), ShapeHash.of(other));
    }
}
