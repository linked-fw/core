package cm.linked.conformance;

import static cm.linked.query.Linked.fields;

import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Topic_;
import cm.linked.fixtures.people.Dog_;
import cm.linked.fixtures.people.Employee_;
import cm.linked.fixtures.people.Person_;
import cm.linked.fixtures.people.Pet_;
import cm.linked.query.DynamicShape;
import cm.linked.query.FieldSet;

/** The {@code fieldset.*} features: fields that are kept apart from a query. */
final class FieldSetCases {

    private FieldSetCases() {}

    private static FieldSet person(String... paths) {
        return FieldSet.of(Person_.SHAPE, paths);
    }

    private static final FieldSet UPPER =
            FieldSet.of(Person_.SHAPE, p -> p.name.ucase().as("upper"));

    private static final FieldSet LOWER =
            FieldSet.of(Person_.SHAPE, p -> p.name.lcase().as("lower"));

    private static final FieldSet MOAS =
            FieldSet.of(Person_.SHAPE, p -> p.friends().where(f -> f.name.eq("Moa")).name);

    static void define(Cases cases) {
        cases.feature("fieldset")
                .fields("labels", () -> person("name", "friends"))
                .fields("callback", () -> FieldSet.of(Person_.SHAPE, p -> fields(p.name, p.friends().name)))
                .fields("shape-iri", () -> FieldSet.of(DynamicShape.of("https://linked.cm/shape/core/Person"), "name"))
                .fields("dotted", () -> person("name", "friends.name", "bestFriend.friends.hobby"))
                .fields("nested-object", () -> person().addUnder("friends", "name", "hobby"))
                .fields("nested-fieldset", () -> person().addUnder("bestFriend", person("name", "hobby")))
                .fields("fieldset-in-list", () -> person("name").add("hobby"))
                .fields("path-object", () -> person("bestFriend.name").add("hobby"))
                .fields("type", () -> person("name", "$type", "bestFriend.$type"))
                .fields(
                        "subselect",
                        () -> FieldSet.of(
                                Person_.SHAPE,
                                p -> p.friends().select(f -> f.name).as("friends")))
                .fields(
                        "computed",
                        () -> FieldSet.of(Person_.SHAPE, p -> p.name.strlen().as("len")))
                .fields("cast", () -> FieldSet.of(Person_.SHAPE, p -> p.pets().as(Dog_.SHAPE).guardDogLevel))
                .fieldsRefused("unknown-label", () -> person("nope"))
                .fieldsRefused("unknown-nested", () -> person("friends.nope"))
                .fieldsRefused("through-literal", () -> person("name.length"))
                .fieldsRefused(
                        "unknown-shape",
                        () -> FieldSet.of(DynamicShape.of("https://example.org/shape/Unknown"), "name"));

        cases.feature("fieldset.all")
                .fields("all", () -> FieldSet.all(Person_.SHAPE))
                .fields("subclass", () -> FieldSet.all(Employee_.SHAPE))
                .fields("depth-one", () -> FieldSet.all(Person_.SHAPE, 1))
                .fields("depth-two", () -> FieldSet.all(Article_.SHAPE, 2))
                .fields("depth-self", () -> FieldSet.all(Pet_.SHAPE, 3))
                .fieldsRefused("depth-zero", () -> FieldSet.all(Person_.SHAPE, 0));

        cases.feature("fieldset.compose")
                .fields("add", () -> person("name").add("hobby", "name", "friends.name"))
                .fields("remove", () -> person("name", "hobby", "friends").remove("hobby"))
                .fields("remove-nested", () -> person("name", "friends.name", "hobby")
                        .remove("name"))
                .fields("pick", () -> person("name", "hobby", "friends").pick("friends", "name"))
                .fields("set", () -> person("name", "hobby").set("friends"))
                .fields("select", () -> person("name", "hobby").set("birthDate"))
                .fields(
                        "merge",
                        () -> FieldSet.merge(person("name", "hobby"), person("hobby", "friends.name"), person("name")))
                .fields(
                        "merge-aggregate",
                        () -> FieldSet.merge(person("friends"), FieldSet.of(Person_.SHAPE, p -> p.friends()
                                .size())))
                .fields("merge-computed", () -> FieldSet.merge(UPPER, LOWER))
                .fields("merge-computed-same", () -> FieldSet.merge(UPPER, UPPER))
                .fields("merge-filtered", () -> FieldSet.merge(MOAS, person("friends.name")))
                .fields(
                        "merge-named",
                        () -> FieldSet.merge(FieldSet.of(Person_.SHAPE, p -> p.name.as("title")), person("name")))
                .fields(
                        "merge-nested",
                        () -> FieldSet.merge(
                                FieldSet.of(Person_.SHAPE, p -> p.friends().select(f -> f.name)),
                                FieldSet.of(Person_.SHAPE, p -> p.friends().select(f -> fields(f.name, f.hobby)))))
                .fields("add-computed", () -> UPPER.add(LOWER))
                .fields("add-filtered", () -> person("friends.name").add(MOAS))
                .query("in-select", () -> Person_.select(person("name").add("hobby"))
                        .limit(3))
                .fields("empty", () -> person("name").remove("name"))
                .fieldsRefused("merge-none", () -> FieldSet.merge())
                .fieldsRefused("merge-shapes", () -> FieldSet.merge(person("name"), FieldSet.of(Topic_.SHAPE, "name")));
    }
}
