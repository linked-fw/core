"""Counting, asking, contexts, transactions, triples, named graphs and declaring shapes."""

from collections.abc import Callable
from typing import Any

from fixtures import entity
from fixtures.field_notes import Article, PressReleaseShape, Section, field
from fixtures.inventory import Part
from fixtures.people import Employee, Metric, Person, Pet
from linked import (
    ComponentsGraph,
    DraftGraph,
    Many,
    NamedGraph,
    Node,
    One,
    OntologyGraph,
    Ordered,
    Query,
    Shape,
    ShapesGraph,
    TriplesBuilder,
    change,
    disallowed,
    get_query_context,
    linked_property,
    literal_property,
    ntriples,
    object_property,
    set_query_context,
    turtle,
)
from linked.ontologies import graphs, shacl, xsd

from . import cases, refused

cases(
    "ask",
    {
        "nobody-list": lambda: Person.select().for_all([]).exists(),
        "by-id": lambda: Person.exists(entity.p1),
        "by-string": lambda: Person.exists("ex:p1"),
        "where": lambda: Person.select().where(lambda p: p.name.equals("Semmy")).exists(),
        "nobody": lambda: Person.select().for_(None).exists(),
        "nobody-shapeless": lambda: Shape.exists(None),
        "projection-dropped": lambda: (
            Person.select(lambda p: p.friends.name)
            .order_by(lambda p: p.name)
            .for_(entity.p1)
            .offset(10)
            .limit(50)
            .exists()
        ),
        "subjects": lambda: Person.select().for_all([entity.p1, entity.p2]).exists(),
        "minus": lambda: (
            Person.select().minus(Employee).minus(lambda p: p.name.equals("Moa")).exists()
        ),
        "graphs": lambda: (
            Person.select().from_("urn:graph:a").where(lambda p: p.name.equals("Moa")).exists()
        ),
        "quantifier": lambda: (
            Person.select().where(lambda p: p.friends.some(lambda f: f.name.equals("Moa"))).exists()
        ),
        "shapeless": lambda: Shape.exists(entity.p1),
        "shapeless-builder": lambda: Shape.exists("linked://tmp/entities/p1"),
        "shapeless-graphs": lambda: Shape.exists(entity.p1).from_(["urn:graph:a", "urn:graph:b"]),
        "context-where": lambda: (
            Person.select()
            .where(lambda p: p.best_friend.equals(get_query_context("user")))
            .exists()
        ),
    },
)
refused("ask", {"no-graphs": lambda: Shape.exists(entity.p1).from_([])})

cases(
    "count",
    {
        "nobody-list": lambda: Person.select().for_all([]).count(),
        "shape": lambda: Person.select().count(),
        "where": lambda: Person.select().where(lambda p: p.name.equals("Semmy")).count(),
        "to-count": lambda: Person.select().where(lambda p: p.name.equals("Semmy")).count(),
        "projection-dropped": lambda: (
            Person.select(lambda p: [p.name, p.friends.name])
            .order_by(lambda p: p.name)
            .where(lambda p: p.name.equals("Semmy"))
            .limit(10)
            .offset(20)
            .count()
        ),
        "one-subject": lambda: Person.select().for_(entity.p1).count(),
        "subjects": lambda: Person.select().for_all([entity.p1, entity.p2]).count(),
        "minus": lambda: Person.select().minus(Employee).minus(lambda p: p.hobby).count(),
        "context": lambda: Person.select().for_(get_query_context("user")).count(),
        "nobody": lambda: Person.select().for_(None).count(),
        "nobody-where": lambda: (
            Person.select().where(lambda p: p.name.equals("Semmy")).for_(None).count()
        ),
        "one": lambda: Person.select().one().count(),
        "graphs": lambda: Person.select().from_("urn:graph:a").count(),
        "graphs-on-count": lambda: Person.select().count().from_(["urn:graph:a", graphs.default]),
        "everything": lambda: (
            Person.select()
            .from_("urn:graph:a")
            .minus(Employee)
            .where(lambda p: p.name.equals("Moa"))
            .for_all([entity.p1])
            .count()
        ),
        "aggregate-where": lambda: Metric.select().where(lambda p: p.scores.max().gt(10)).count(),
        "context-where": lambda: (
            Person.select().where(lambda p: p.best_friend.equals(get_query_context("user"))).count()
        ),
    },
)
refused("count", {"root-shape": lambda: Shape.select().count()})

cases(
    "fixtures.asks",
    {
        "exists-by-id": lambda: Person.exists(entity.p1),
        "exists-where": lambda: Person.select().where(lambda p: p.name.equals("Semmy")).exists(),
        "exists-normalised": lambda: (
            Person.select(lambda p: [p.name, p.friends.name])
            .order_by(lambda p: p.name)
            .for_(entity.p1)
            .exists()
        ),
        "exists-paginated": lambda: (
            Person.select(lambda p: p.friends.name).for_(entity.p1).offset(10).limit(50).exists()
        ),
    },
)


def as_user(query: Callable[[], Query[Any]]) -> Query[Any]:
    """Writes a query while the context `user` is a known node."""
    set_query_context("user", entity.p3)
    return query()


def set_later(query: Callable[[], Query[Any]], before: Node | None = None) -> Query[Any]:
    """Writes a query, and makes `user` another node before it becomes JSON."""
    set_query_context("user", before)
    written = query()
    set_query_context("user", entity.p4)
    return written


cases(
    "fixtures.counts",
    {
        "count-all": lambda: Person.select().count(),
        "count-where": lambda: Person.select().where(lambda p: p.name.equals("Semmy")).count(),
        "count-by-id": lambda: Person.select().for_(entity.p1).count(),
        "count-minus": lambda: Person.select().minus(Employee).count(),
        "count-normalised": lambda: (
            Person.select(lambda p: [p.name, p.friends.name])
            .order_by(lambda p: p.name)
            .where(lambda p: p.name.equals("Semmy"))
            .count()
        ),
        "count-paginated": lambda: (
            Person.select(lambda p: p.friends.name)
            .where(lambda p: p.name.equals("Semmy"))
            .offset(10)
            .limit(50)
            .count()
        ),
        "count-by-subjects": lambda: Person.select().for_all([entity.p1, entity.p2]).count(),
        "count-by-context-subject": lambda: as_user(
            lambda: Person.select().for_(get_query_context("user")).count()
        ),
        "count-multi-valued-where": lambda: (
            Person.select().where(lambda p: p.nick_names.equals("Sem")).count()
        ),
    },
)

user = get_query_context("user")


def person() -> type[Person]:
    return get_query_context("user", Person)


cases(
    "context",
    {
        "subject": lambda: Person.select(lambda p: p.name).for_(user),
        "subject-after-null": lambda: Person.select(lambda p: p.name).for_(None).for_(user),
        "subject-set-after-null": lambda: set_later(
            lambda: Person.select(lambda p: p.name).for_(None).for_(user), before=entity.p3
        ),
        "path-other-shape": lambda: as_user(
            lambda: Article.select(lambda p: p.title).where(
                lambda p: p.author.name.equals(person().name)
            )
        ),
        "subject-set": lambda: as_user(lambda: Person.select(lambda p: p.name).for_(user)),
        "where": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.best_friend.equals(user)
        ),
        "where-set": lambda: as_user(
            lambda: Person.select(lambda p: p.name).where(lambda p: p.best_friend.equals(user))
        ),
        "where-subject": lambda: Person.select(lambda p: p.name).where(lambda p: p.id.equals(user)),
        "where-set-relation": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.friends.equals(user)
        ),
        "where-some": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.friends.some(lambda f: f.id.equals(user))
        ),
        "one-of": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.best_friend.one_of([user, entity.p2])
        ),
        "path": lambda: as_user(
            lambda: Person.select(lambda p: p.name).where(lambda p: p.name.equals(person().name))
        ),
        "path-override": lambda: as_user(
            lambda: Person.select(lambda p: p.name).where(
                lambda p: p.name.equals(get_query_context("user", Employee).name)
            )
        ),
        "update-computed": lambda: as_user(
            lambda: Person.update(lambda p: {"name": person().name.ucase()}).for_(entity.p1)
        ),
        "path-argument": lambda: as_user(
            lambda: Article.select(lambda p: p.title).where(
                lambda p: p.title.contains(person().name)
            )
        ),
        "path-size": lambda: as_user(
            lambda: Person.select(lambda p: p.name).where(
                lambda p: p.friends.size().gt(person().friends.size())
            )
        ),
        "path-size-first": lambda: as_user(
            lambda: Person.select(lambda p: p.name).where(lambda p: person().friends.size().gt(1))
        ),
        "path-size-other-shape": lambda: as_user(
            lambda: Article.select(lambda p: p.title).where(
                lambda p: p.word_count.gt(person().friends.size())
            )
        ),
        "sort-computed": lambda: as_user(
            lambda: Person.select(lambda p: p.name).order_by(lambda p: p.name.equals(person().name))
        ),
        "path-field": lambda: as_user(
            lambda: Person.select(lambda p: {"mine": p.name, "theirs": person().name})
        ),
        "path-field-other-shape": lambda: as_user(
            lambda: Article.select(lambda p: {"title": p.title, "theirs": person().name})
        ),
        "minus": lambda: Person.select(lambda p: p.name).minus(lambda p: p.id.equals(user)),
        "inline-filter": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.best_friend.equals(user)).name
        ),
        "update-target": lambda: Person.update(hobby="Chess").for_(user),
        "update-target-set": lambda: as_user(lambda: Person.update(hobby="Chess").for_(user)),
        "update-value-set": lambda: as_user(
            lambda: Person.update(best_friend=user).for_(entity.p1)
        ),
        "delete-set": lambda: as_user(lambda: Person.delete(user)),
        "upsert-target": lambda: Person.upsert(hobby="Chess").for_(user),
        "update-value": lambda: Person.update(best_friend=user).for_(entity.p1),
        "create-value": lambda: Person.create(friends=[entity.p2, user]),
        "add": lambda: Person.update(friends=change(add=[user])).for_(entity.p1),
        "remove-set": lambda: as_user(
            lambda: Person.update(friends=change(remove=[user])).for_(entity.p1)
        ),
        "delete": lambda: Person.delete(user),
        "subject-then-changed": lambda: set_later(
            lambda: Person.select(lambda p: p.name).for_(user), before=entity.p3
        ),
        "subject-then-set": lambda: set_later(lambda: Person.select(lambda p: p.name).for_(user)),
        "subjects-then-changed": lambda: set_later(
            lambda: Person.select(lambda p: p.name).for_all([user, entity.p1]), before=entity.p3
        ),
        "update-target-then-changed": lambda: set_later(
            lambda: Person.update(hobby="Chess").for_(user), before=entity.p3
        ),
        "update-target-then-set": lambda: set_later(
            lambda: Person.update(hobby="Chess").for_(user)
        ),
        "upsert-target-then-changed": lambda: set_later(
            lambda: Person.upsert(hobby="Chess").for_(user), before=entity.p3
        ),
        "remove-then-changed": lambda: set_later(
            lambda: Person.update(friends=change(remove=[user])).for_(entity.p1), before=entity.p3
        ),
        "remove-then-set": lambda: set_later(
            lambda: Person.update(friends=change(remove=[user])).for_(entity.p1)
        ),
        "add-set": lambda: as_user(
            lambda: Person.update(friends=change(add=[user])).for_(entity.p1)
        ),
    },
)
refused(
    "context",
    {
        "sort": lambda: as_user(
            lambda: Person.select(lambda p: p.name).order_by(lambda p: person().name)
        ),
        "path-nested": lambda: as_user(
            lambda: Person.select(lambda p: p.name).where(
                lambda p: p.name.equals(person().best_friend.name)
            )
        ),
        "quantifier": lambda: as_user(
            lambda: Person.select(lambda p: p.name).where(
                lambda p: person().friends.some(lambda f: f.name.equals("Moa"))
            )
        ),
        "subjects-unset": lambda: Person.select(lambda p: p.name).for_all([user, entity.p1]),
        "remove-unset": lambda: Person.update(friends=change(remove=[user])).for_(entity.p1),
    },
)

cases(
    "transactions",
    {
        "select": lambda: (
            Person.select(lambda p: p.name).from_("urn:graph:a").in_transaction("t-1")
        ),
        "create": lambda: Person.create(name="Moa").in_transaction("t-1"),
        "update": lambda: Person.update(name="Moa").for_(entity.p1).in_transaction("t-1"),
        "delete": lambda: Person.delete(entity.p1).in_transaction("t-1"),
        "count": lambda: Person.select().count().in_transaction("t-1"),
        "same-again": lambda: (
            Person.select(lambda p: p.name).in_transaction("t-1").in_transaction("t-1")
        ),
        "count-after": lambda: Person.select(lambda p: p.name).in_transaction("t-1").count(),
        "exists-after": lambda: Person.select(lambda p: p.name).in_transaction("t-1").exists(),
        "step-after": lambda: Person.select(lambda p: p.name).in_transaction("t-1").limit(3),
        "target-after": lambda: Person.update(name="Moa").in_transaction("t-1").for_(entity.p1),
    },
)
refused(
    "transactions",
    {
        "other-id": lambda: (
            Person.select(lambda p: p.name).in_transaction("t-1").in_transaction("t-2")
        ),
        "empty-id": lambda: Person.select(lambda p: p.name).in_transaction(""),
    },
)

cases(
    "triples",
    {
        "node": lambda: TriplesBuilder.for_node(entity.p1),
        "to-node": lambda: TriplesBuilder.to_node(entity.p1),
        "predicate": lambda: TriplesBuilder.with_predicate(field.tag).from_("urn:graph:a"),
        "node-predicate": lambda: TriplesBuilder.for_node(entity.p1).with_predicate(field.tag),
        "to-node-predicate": lambda: TriplesBuilder.to_node(entity.p1).with_predicate(field.tag),
        "graphs": lambda: TriplesBuilder.for_node(entity.p1).from_(
            ["urn:graph:b", "urn:graph:a", "urn:graph:b"]
        ),
        "everything": lambda: (
            TriplesBuilder.for_node(entity.p1)
            .limit(10)
            .from_("urn:graph:a")
            .with_predicate(field.tag)
        ),
        "graph": lambda: DraftGraph.read_content("urn:graph:draft"),
        "graph-limit": lambda: NamedGraph.read_content("urn:graph:draft").limit(1001),
        "exec": lambda: TriplesBuilder.for_node(entity.p1),
        "exists": lambda: TriplesBuilder.for_node(entity.p1).limit(10).exists(),
    },
)
refused(
    "triples",
    {
        "relative": lambda: TriplesBuilder.for_node(Node("p1")),
        "limit-zero": lambda: TriplesBuilder.for_node(entity.p1).limit(0),
        "limit-fraction": lambda: TriplesBuilder.for_node(entity.p1).limit(
            1.5  # type: ignore[arg-type]
        ),
        "predicate-alone": lambda: TriplesBuilder.with_predicate(field.tag),
        "graph-from": lambda: DraftGraph.read_content("urn:graph:draft").from_("urn:graph:a"),
        "empty-graphs": lambda: TriplesBuilder.for_node(entity.p1).from_([]),
    },
)

cases(
    "triples.terms",
    {
        "objects": lambda: (
            TriplesBuilder.to_node([field.A, field.B]).from_("urn:graph:a").which_exist()
        ),
        "objects-predicate": lambda: (
            TriplesBuilder.to_node([field.A, field.B])
            .with_predicate(field.topic)
            .from_("urn:graph:a")
            .which_exist()
        ),
        "predicates": lambda: (
            TriplesBuilder.with_predicate([field.a, field.b]).from_("urn:graph:a").which_exist()
        ),
        "predicates-node": lambda: (
            TriplesBuilder.for_node(entity.p1).with_predicate([field.a, field.b]).which_exist()
        ),
        "limit-dropped": lambda: (
            TriplesBuilder.to_node([field.A]).from_("urn:graph:a").limit(5).which_exist()
        ),
        "repeats": lambda: (
            TriplesBuilder.to_node([field.A, field.A]).from_("urn:graph:a").which_exist()
        ),
        "objects-alone": lambda: TriplesBuilder.to_node([field.A, field.B]).which_exist(),
        "objects-predicate-alone": lambda: (
            TriplesBuilder.to_node([field.A]).with_predicate(field.topic).which_exist()
        ),
        "objects-none": lambda: TriplesBuilder.to_node([]).from_("urn:graph:a").which_exist(),
        "predicates-none": lambda: (
            TriplesBuilder.with_predicate([]).from_("urn:graph:a").which_exist()
        ),
        "predicates-to-node": lambda: (
            TriplesBuilder.to_node(entity.p1).with_predicate([field.a, field.b]).which_exist()
        ),
        "which-exist": lambda: TriplesBuilder.to_node([field.A]).from_("urn:graph:a").which_exist(),
        "exists": lambda: TriplesBuilder.to_node([field.A]).from_("urn:graph:a").exists(),
    },
)
refused(
    "triples.terms",
    {
        "two-lists": lambda: TriplesBuilder.to_node([field.A]).with_predicate([field.b]),
        "exec": lambda: TriplesBuilder.to_node([field.A]).from_("urn:graph:a"),
        "predicates-alone": lambda: TriplesBuilder.with_predicate([field.a]).which_exist(),
        "one-term": lambda: TriplesBuilder.to_node(field.A).from_("urn:graph:a").which_exist(),
    },
)

cases(
    "graph-queries",
    {
        "create": lambda: OntologyGraph.create(
            id="urn:graph:o", package="@example/x", version="1.0.0"
        ),
        "create-bare": lambda: NamedGraph.create(id="urn:graph:a"),
        "create-all-fields": lambda: OntologyGraph.create(
            id="urn:graph:o",
            package="@example/x",
            sources=["https://example.org/a.ttl"],
            attributed_to=entity.p1,
            feeds_hierarchy=True,
            package_hashes=["h1", "h2"],
        ),
        "create-content": lambda: DraftGraph.create(id="urn:graph:d").with_content(
            turtle('<urn:a> <urn:b> "c" .')
        ),
        "create-content-hash": lambda: ShapesGraph.create(
            id="urn:graph:s", package="@example/x"
        ).with_content(ntriples('<urn:a> <urn:b> "c" .\n'), content_hash="abc"),
        "update": lambda: OntologyGraph.update(version="1.1.0").for_("urn:graph:o"),
        "update-replace": lambda: (
            OntologyGraph.update(version="1.1.0").for_("urn:graph:o").replace_content(turtle(""))
        ),
        "update-patch": lambda: (
            OntologyGraph.update(version="1.1.0")
            .for_("urn:graph:o")
            .patch_content(
                insert=turtle("<urn:a> <urn:b> 1 ."),
                delete=turtle("<urn:a> <urn:b> 2 ."),
                content_hash="h",
            )
        ),
        "update-unset": lambda: ComponentsGraph.update(attributed_to=None).for_("urn:graph:c"),
        "replace": lambda: DraftGraph.replace_content("urn:graph:d", turtle("<urn:a> <urn:b> 1 .")),
        "replace-hash": lambda: DraftGraph.replace_content(
            "urn:graph:d", turtle("<urn:a> <urn:b> 1 ."), content_hash="h"
        ),
        "replace-text-first": lambda: DraftGraph.replace_content(
            "urn:graph:d", {"text": "<urn:a> <urn:b> 1 .", "mediaType": "text/turtle"}
        ),
        "replace-text-first-sent": lambda: DraftGraph.replace_content(
            "urn:graph:d", {"text": "<urn:a> <urn:b> 1 .", "mediaType": "text/turtle"}
        ),
        "patch-text-first": lambda: DraftGraph.patch_content(
            "urn:graph:d", insert={"text": "<urn:a> <urn:b> 1 .", "mediaType": "text/turtle"}
        ),
        "patch": lambda: DraftGraph.patch_content(
            "urn:graph:d", insert=turtle("<urn:a> <urn:b> 1 .")
        ),
        "drop": lambda: DraftGraph.delete("urn:graph:d"),
        "own-name": lambda: OntologyGraph.create(
            id=OntologyGraph.iri_for("@example/Field_Notes"), package="@example/Field_Notes"
        ),
        "shapes-name": lambda: ShapesGraph.delete(ShapesGraph.iri_for("acme.inventory")),
        "records": lambda: NamedGraph.select(lambda p: [p.name, p.content_hash, p.modified]),
        "exec": lambda: DraftGraph.delete("urn:graph:d"),
        "patch-both": lambda: DraftGraph.patch_content(
            "urn:graph:d",
            insert=turtle("<urn:a> <urn:b> 1 ."),
            delete=turtle("<urn:a> <urn:b> 2 ."),
        ),
        "patch-delete-first": lambda: DraftGraph.patch_content(
            "urn:graph:d",
            delete=turtle("<urn:a> <urn:b> 2 ."),
            insert=turtle("<urn:a> <urn:b> 1 ."),
        ),
        "patch-delete-first-sent": lambda: DraftGraph.patch_content(
            "urn:graph:d",
            delete=turtle("<urn:a> <urn:b> 2 ."),
            insert=turtle("<urn:a> <urn:b> 1 ."),
        ),
        "patch-delete": lambda: DraftGraph.patch_content(
            "urn:graph:d", delete=turtle("<urn:a> <urn:b> 2 .")
        ),
    },
)
refused(
    "graph-queries",
    {
        "relative": lambda: DraftGraph.delete("d"),
        "portable": lambda: DraftGraph.delete(graphs.default),
        "registry": lambda: NamedGraph.update().for_(graphs.registry),
        "upsert": lambda: DraftGraph.upsert(),
        "delete-all": lambda: DraftGraph.delete_all(),
        "delete-where": lambda: DraftGraph.delete_where(lambda p: p.name.is_defined()),
    },
)

cases(
    "shape.iri",
    {
        "package": lambda: Article.select(),
        "own-root": lambda: Part.select(),
        "explicit-name": lambda: PressReleaseShape.select(),
    },
)

# --- declarations that are refused ----------------------------------------------------------


def lower_min() -> None:
    class LowerMin(Section):
        heading: One[str] = literal_property(min_count=0)


def higher_max() -> None:
    class HigherMax(Person):
        name: Many[str] = literal_property(max_count=2)  # type: ignore[assignment]


def other_datatype() -> None:
    class OtherDatatype(Section):
        position: One[int] = literal_property(datatype=xsd.decimal)


def other_path() -> None:
    class OtherPath(Section):
        heading: One[str] = literal_property(path=field.otherHeading)


def other_shape() -> None:
    class OtherShape(Person):
        best_friend: One[Pet] = object_property()  # type: ignore[assignment]


def wider_kind() -> None:
    class WiderKind(Person):
        name: One[str] = literal_property(node_kind=shacl.IRIOrLiteral)


def not_owned() -> None:
    class NotOwned(Section):
        subsections: Many[Section] = object_property(contains=False)


def now_a_list() -> None:
    class NowAList(Person):
        nick_names: Ordered[str] = literal_property()


def deactivates() -> None:
    class Deactivates(Person):
        hobby: One[str] = literal_property(deactivated=True)


def disallows_required() -> None:
    class DisallowRequired(Section):
        heading = disallowed()


def disallows_required_above() -> None:
    class PlainSection(Section):
        pass

    class DisallowRequiredAbove(PlainSection):
        heading = disallowed()


def max_below_min() -> None:
    class MaxBelowMin(Section):
        heading: One[str] = literal_property(path=field.heading, max_count=0)


def min_above_max() -> None:
    class MinAboveMax(Section):
        position: One[int] = literal_property(path=field.position, min_count=2)


def requires_disallowed() -> None:
    class WithoutPosition(Section):
        position = disallowed()

    class RequireDisallowed(WithoutPosition):
        position: Many[int] = literal_property(path=field.position, min_count=1)


def same_path() -> None:
    class SamePath(Person):
        pastime: One[str] = literal_property(path="https://example.org/props/hobby")


refused(
    "shape.inheritance",
    {
        "lower-min": lower_min,
        "higher-max": higher_max,
        "other-datatype": other_datatype,
        "other-path": other_path,
        "other-shape": other_shape,
        "wider-kind": wider_kind,
        "not-owned": not_owned,
        "list": now_a_list,
        "deactivate": deactivates,
        "same-path": same_path,
        "disallow-required": disallows_required,
        "disallow-required-above": disallows_required_above,
        "max-below-min": max_below_min,
        "min-above-max": min_above_max,
        "require-disallowed": requires_disallowed,
    },
)


def dollar_label() -> None:
    class DollarLabel(Shape):
        price: One[Any] = linked_property(path=field.x5, label="$price")


def and_label() -> None:
    class AndLabel(Shape):
        and_: One[Any] = linked_property(path=field.x6)


refused("shape.labels", {"dollar": dollar_label, "and": and_label})


def list_with_shape() -> None:
    class BadListShape(Shape):
        items: Ordered[Node] = object_property(path=field.x1, shape=Person)


def list_with_datatype() -> None:
    class BadListDatatype(Shape):
        items: Ordered[str] = literal_property(path=field.x2, datatype=xsd.string)


def list_with_max_count() -> None:
    class BadListMaxCount(Shape):
        items: Ordered[str] = literal_property(path=field.x3, max_count=3)


def list_with_node_kind() -> None:
    class BadListNodeKind(Shape):
        items: Ordered[Any] = linked_property(path=field.x4, node_kind=shacl.IRI)


refused(
    "shape.lists",
    {
        "with-shape": list_with_shape,
        "with-datatype": list_with_datatype,
        "with-max-count": list_with_max_count,
        "with-node-kind": list_with_node_kind,
    },
)


def owns_nothing() -> None:
    class OwnsNothing(Shape):
        parts: Many[Node] = object_property(path=field.x7, contains=True)


refused("shape.owned-refusals", {"without-shape": owns_nothing})


def bad_path() -> None:
    class BadPath(Shape):
        bad: One[str] = literal_property(path="field:a/not an iri")


def relative_path() -> None:
    class RelativePath(Shape):
        bad: One[str] = literal_property(path=Node("not an iri"))


def unclosed_path() -> None:
    class UnclosedPath(Shape):
        bad: One[str] = literal_property(path="(field:a/field:b")


refused(
    "shape.paths",
    {"empty-step": bad_path, "no-iri": relative_path, "unclosed": unclosed_path},
)
