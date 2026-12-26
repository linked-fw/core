package cm.linked.conformance;

import static cm.linked.query.Linked.fields;

import cm.linked.fixtures.people.Person_;
import cm.linked.query.Expr;
import cm.linked.query.FieldSet;
import cm.linked.query.Query;
import cm.linked.query.Selection;
import java.util.function.Function;
import java.util.function.Supplier;

/** Paths that end at the same node. */
final class SharedCases {

    private SharedCases() {}

    private static Supplier<? extends Query<?>> of(Function<Person_.Node, Selection> selection) {
        return () -> Person_.select(selection);
    }

    /** The two hobbies, for the cases that ask more of the select. */
    private static Selection hobbies(Person_.Node p) {
        return fields(p.hobby.sharedAs("hobby"), p.bestFriend().hobby.sharedAs("hobby"));
    }

    static void define(Cases cases) {
        cases.feature("fieldset.compose")
                .fields(
                        "shared-nodes",
                        () -> FieldSet.of(
                                Person_.SHAPE,
                                p -> fields(p.bestFriend().hobby.sharedAs("hobby"), p.hobby.sharedAs("hobby"))));
        cases.feature("select.shared-nodes")
                .query(
                        "texts",
                        of(p -> fields(p.name, p.bestFriend().hobby.sharedAs("hobby"), p.hobby.sharedAs("hobby"))))
                .query("matches", of(p -> {
                    var hobby = p.bestFriend().hobby.sharedAs("hobby");
                    return fields(p.name, hobby, p.hobby.sharedWith(hobby));
                }))
                .query(
                        "through-set",
                        of(p -> fields(p.name, p.friends().hobby.sharedAs("hobby"), p.hobby.sharedAs("hobby"))))
                .query(
                        "labels",
                        of(p -> fields(p.name, p.bestFriend().hobby.sharedAs("hobby"), p.hobby.sharedAs("hobby"))))
                .query(
                        "named",
                        of(p -> fields(
                                p.bestFriend().hobby.sharedAs("hobby").as("theirs"),
                                p.hobby.sharedAs("hobby").as("own"))))
                .query(
                        "relations",
                        of(p -> fields(
                                p.friends().sharedAs("mate"), p.bestFriend().sharedAs("mate"))))
                .query(
                        "subselect",
                        of(p -> fields(
                                p.friends().sharedAs("mate").select(f -> f.name),
                                p.bestFriend().sharedAs("mate"))))
                .query(
                        "filtered",
                        of(p -> fields(
                                p.friends().where(f -> f.name.eq("Moa")).sharedAs("mate"),
                                p.bestFriend().sharedAs("mate"))))
                .query(
                        "nested",
                        of(p -> fields(p.hobby.sharedAs("hobby"), p.friends().select(f -> f.hobby.sharedAs("hobby")))))
                .query(
                        "set",
                        of(p -> fields(
                                p.nickNames.sharedAs("nick"), p.friends().name.sharedAs("nick"))))
                .query("set-matches", of(p -> {
                    var nick = p.name.sharedAs("nick");
                    return fields(nick, p.nickNames.sharedWith(nick));
                }))
                .query("one", of(p -> fields(p.name, p.hobby.sharedAs("hobby"))))
                .query(
                        "with-min",
                        of(p -> fields(
                                p.hobby.sharedAs("hobby").as("a"),
                                p.bestFriend().hobby.sharedAs("hobby").as("b"),
                                p.friends().name.min().as("first"))))
                .query("grouped", () -> Person_.select(p -> fields(
                                p.hobby.sharedAs("hobby").as("hobby"),
                                p.bestFriend().hobby.sharedAs("hobby").as("mates"),
                                Expr.count().as("n")))
                        .groupBy("hobby", "mates"))
                .query("in-condition", () -> Person_.select(p -> p.name)
                        .where(p -> p.hobby.sharedAs("hobby").eq("Go")))
                .refused(
                        "onwards",
                        of(p -> fields(
                                p.friends().sharedAs("mate").name,
                                p.bestFriend().sharedAs("mate"))))
                .refused("subject", of(p -> fields(p.sharedAs("me"), p.name)))
                .refused("empty-name", of(p -> p.hobby.sharedAs("")))
                .refused("matches-unnamed", of(p -> fields(p.hobby, p.hobby.sharedWith(p.bestFriend().hobby))))
                .refused("count", () -> Person_.select(SharedCases::hobbies).count())
                .refused("exists", () -> Person_.select(SharedCases::hobbies).exists());
    }
}
