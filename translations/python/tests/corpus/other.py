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
    Triples,
    change,
    context,
    graphs,
    ntriples,
    prop,
    set_context,
    sh,
    turtle,
    xsd,
)

from . import cases, refused

cases(
    "ask",
    {
        "by-id": lambda: Person.exists(entity.p1),
        "by-string": lambda: Person.exists("ex:p1"),
        "where": lambda: Person.select().where(Person.name == "Semmy").exists(),
        "projection-dropped": lambda: (
            Person.select(Person.friends.name)
            .order_by(Person.name)
            .for_id(entity.p1)
            .offset(10)
            .limit(50)
            .exists()
        ),
        "subjects": lambda: Person.select().for_ids([entity.p1, entity.p2]).exists(),
        "minus": lambda: Person.select().exclude(Employee).exclude(Person.name == "Moa").exists(),
        "graphs": lambda: (
            Person.select().from_graphs("urn:graph:a").where(Person.name == "Moa").exists()
        ),
        "quantifier": lambda: (
            Person.select().where(Person.friends.any(Person.name == "Moa")).exists()
        ),
        "shapeless": lambda: Shape.exists(entity.p1),
        "shapeless-builder": lambda: Shape.exists("linked://tmp/entities/p1"),
        "shapeless-graphs": lambda: Shape.exists(entity.p1).from_graphs(
            "urn:graph:a", "urn:graph:b"
        ),
    },
)
refused("ask", {"no-graphs": lambda: Shape.exists(entity.p1).from_graphs()})

cases(
    "count",
    {
        "shape": lambda: Person.select().count(),
        "where": lambda: Person.select().where(Person.name == "Semmy").count(),
        "to-count": lambda: Person.select().where(Person.name == "Semmy").count(),
        "projection-dropped": lambda: (
            Person.select(Person.name, Person.friends.name)
            .order_by(Person.name)
            .where(Person.name == "Semmy")
            .limit(10)
            .offset(20)
            .count()
        ),
        "one-subject": lambda: Person.select().for_id(entity.p1).count(),
        "subjects": lambda: Person.select().for_ids([entity.p1, entity.p2]).count(),
        "minus": lambda: Person.select().exclude(Employee).exclude(Person.hobby).count(),
        "context": lambda: Person.select().for_id(context("user")).count(),
        "nobody": lambda: Person.select().for_id(None).count(),
        "one": lambda: Person.select().one().count(),
        "graphs": lambda: Person.select().from_graphs("urn:graph:a").count(),
        "graphs-on-count": lambda: (
            Person.select().count().from_graphs("urn:graph:a", graphs.default)
        ),
        "everything": lambda: (
            Person.select()
            .from_graphs("urn:graph:a")
            .exclude(Employee)
            .where(Person.name == "Moa")
            .for_ids([entity.p1])
            .count()
        ),
        "aggregate-where": lambda: Metric.select().where(Metric.scores.max() > 10).count(),
    },
)
refused("count", {"root-shape": lambda: Shape.select().count()})

cases(
    "fixtures.asks",
    {
        "exists-by-id": lambda: Person.exists(entity.p1),
        "exists-where": lambda: Person.select().where(Person.name == "Semmy").exists(),
        "exists-normalised": lambda: (
            Person.select(Person.name, Person.friends.name)
            .order_by(Person.name)
            .for_id(entity.p1)
            .exists()
        ),
        "exists-paginated": lambda: (
            Person.select(Person.friends.name).for_id(entity.p1).offset(10).limit(50).exists()
        ),
    },
)


def as_user(query: Callable[[], Query]) -> Query:
    """Writes a query while the context `user` is a known node."""
    set_context("user", entity.p3)
    return query()


def set_later(query: Callable[[], Query], before: Node | None = None) -> Query:
    """Writes a query, and makes `user` another node before it becomes JSON."""
    set_context("user", before)
    written = query()
    set_context("user", entity.p4)
    return written


cases(
    "fixtures.counts",
    {
        "count-all": lambda: Person.select().count(),
        "count-where": lambda: Person.select().where(Person.name == "Semmy").count(),
        "count-by-id": lambda: Person.select().for_id(entity.p1).count(),
        "count-minus": lambda: Person.select().exclude(Employee).count(),
        "count-normalised": lambda: (
            Person.select(Person.name, Person.friends.name)
            .order_by(Person.name)
            .where(Person.name == "Semmy")
            .count()
        ),
        "count-paginated": lambda: (
            Person.select(Person.friends.name)
            .where(Person.name == "Semmy")
            .offset(10)
            .limit(50)
            .count()
        ),
        "count-by-subjects": lambda: Person.select().for_ids([entity.p1, entity.p2]).count(),
        "count-by-context-subject": lambda: as_user(
            lambda: Person.select().for_id(context("user")).count()
        ),
        "count-multi-valued-where": lambda: (
            Person.select().where(Person.nick_names == "Sem").count()
        ),
    },
)

user = context("user")
cases(
    "context",
    {
        "subject": lambda: Person.select(Person.name).for_id(user),
        "subject-after-null": lambda: Person.select(Person.name).for_id(None).for_id(user),
        "subject-set-after-null": lambda: set_later(
            lambda: Person.select(Person.name).for_id(None).for_id(user), before=entity.p3
        ),
        "path-other-shape": lambda: as_user(
            lambda: Article.select(Article.title).where(Article.author.name == user[Person.name])
        ),
        "subject-set": lambda: as_user(lambda: Person.select(Person.name).for_id(user)),
        "where": lambda: Person.select(Person.name).where(Person.best_friend == user),
        "where-set": lambda: as_user(
            lambda: Person.select(Person.name).where(Person.best_friend == user)
        ),
        "where-subject": lambda: Person.select(Person.name).where(Person.id == user),
        "where-set-relation": lambda: Person.select(Person.name).where(Person.friends == user),
        "where-some": lambda: Person.select(Person.name).where(
            Person.friends.any(Person.id == user)
        ),
        "one-of": lambda: Person.select(Person.name).where(
            Person.best_friend.in_([user, entity.p2])
        ),
        "path": lambda: as_user(
            lambda: Person.select(Person.name).where(Person.name == user[Person.name])
        ),
        "path-nested": lambda: as_user(
            lambda: Person.select(Person.name).where(Person.name == user[Person.best_friend.name])
        ),
        "minus": lambda: Person.select(Person.name).exclude(Person.id == user),
        "inline-filter": lambda: Person.select(
            Person.friends.where(Person.best_friend == user).name
        ),
        "update-target": lambda: Person.update(hobby="Chess").for_id(user),
        "update-target-set": lambda: as_user(lambda: Person.update(hobby="Chess").for_id(user)),
        "update-value-set": lambda: as_user(
            lambda: Person.update(best_friend=user).for_id(entity.p1)
        ),
        "delete-set": lambda: as_user(lambda: Person.delete(user)),
        "upsert-target": lambda: Person.upsert(hobby="Chess").for_id(user),
        "update-value": lambda: Person.update(best_friend=user).for_id(entity.p1),
        "create-value": lambda: Person.create(friends=[entity.p2, user]),
        "add": lambda: Person.update(friends=change(add=[user])).for_id(entity.p1),
        "remove-set": lambda: as_user(
            lambda: Person.update(friends=change(remove=[user])).for_id(entity.p1)
        ),
        "delete": lambda: Person.delete(user),
        "subject-then-changed": lambda: set_later(
            lambda: Person.select(Person.name).for_id(user), before=entity.p3
        ),
        "subject-then-set": lambda: set_later(lambda: Person.select(Person.name).for_id(user)),
        "subjects-then-changed": lambda: set_later(
            lambda: Person.select(Person.name).for_ids([user, entity.p1]), before=entity.p3
        ),
        "update-target-then-changed": lambda: set_later(
            lambda: Person.update(hobby="Chess").for_id(user), before=entity.p3
        ),
        "update-target-then-set": lambda: set_later(
            lambda: Person.update(hobby="Chess").for_id(user)
        ),
        "upsert-target-then-changed": lambda: set_later(
            lambda: Person.upsert(hobby="Chess").for_id(user), before=entity.p3
        ),
        "remove-then-changed": lambda: set_later(
            lambda: Person.update(friends=change(remove=[user])).for_id(entity.p1), before=entity.p3
        ),
        "remove-then-set": lambda: set_later(
            lambda: Person.update(friends=change(remove=[user])).for_id(entity.p1)
        ),
        "add-set": lambda: as_user(
            lambda: Person.update(friends=change(add=[user])).for_id(entity.p1)
        ),
    },
)

cases(
    "transactions",
    {
        "select": lambda: (
            Person.select(Person.name).from_graphs("urn:graph:a").in_transaction("t-1")
        ),
        "create": lambda: Person.create(name="Moa").in_transaction("t-1"),
        "update": lambda: Person.update(name="Moa").for_id(entity.p1).in_transaction("t-1"),
        "delete": lambda: Person.delete(entity.p1).in_transaction("t-1"),
        "count": lambda: Person.select().count().in_transaction("t-1"),
        "same-again": lambda: (
            Person.select(Person.name).in_transaction("t-1").in_transaction("t-1")
        ),
    },
)
refused(
    "transactions",
    {
        "other-id": lambda: Person.select(Person.name).in_transaction("t-1").in_transaction("t-2"),
        "empty-id": lambda: Person.select(Person.name).in_transaction(""),
    },
)

cases(
    "triples",
    {
        "node": lambda: Triples.for_node(entity.p1),
        "to-node": lambda: Triples.to_node(entity.p1),
        "predicate": lambda: Triples.for_predicate(field.tag).from_graphs("urn:graph:a"),
        "node-predicate": lambda: Triples.for_node(entity.p1).with_predicate(field.tag),
        "to-node-predicate": lambda: Triples.to_node(entity.p1).with_predicate(field.tag),
        "graphs": lambda: Triples.for_node(entity.p1).from_graphs(
            "urn:graph:b", "urn:graph:a", "urn:graph:b"
        ),
        "everything": lambda: (
            Triples.for_node(entity.p1)
            .limit(10)
            .from_graphs("urn:graph:a")
            .with_predicate(field.tag)
        ),
        "graph": lambda: DraftGraph.read_content("urn:graph:draft"),
        "graph-limit": lambda: NamedGraph.read_content("urn:graph:draft").limit(1001),
        "exec": lambda: Triples.for_node(entity.p1),
        "exists": lambda: Triples.for_node(entity.p1).limit(10).exists(),
    },
)
refused(
    "triples",
    {
        "relative": lambda: Triples.for_node(Node("p1")),
        "limit-zero": lambda: Triples.for_node(entity.p1).limit(0),
        "limit-fraction": lambda: Triples.for_node(entity.p1).limit(
            1.5  # type: ignore[arg-type]
        ),
        "predicate-alone": lambda: Triples.for_predicate(field.tag),
        "graph-from": lambda: DraftGraph.read_content("urn:graph:draft").from_graphs("urn:graph:a"),
        "empty-graphs": lambda: Triples.for_node(entity.p1).from_graphs(),
    },
)

cases(
    "triples.terms",
    {
        "objects": lambda: (
            Triples.to_node([field.A, field.B]).from_graphs("urn:graph:a").which_exist()
        ),
        "objects-predicate": lambda: (
            Triples.to_node([field.A, field.B])
            .with_predicate(field.topic)
            .from_graphs("urn:graph:a")
            .which_exist()
        ),
        "predicates": lambda: (
            Triples.for_predicate([field.a, field.b]).from_graphs("urn:graph:a").which_exist()
        ),
        "predicates-node": lambda: (
            Triples.for_node(entity.p1).with_predicate([field.a, field.b]).which_exist()
        ),
        "limit-dropped": lambda: (
            Triples.to_node([field.A]).from_graphs("urn:graph:a").limit(5).which_exist()
        ),
        "repeats": lambda: (
            Triples.to_node([field.A, field.A]).from_graphs("urn:graph:a").which_exist()
        ),
        "objects-alone": lambda: Triples.to_node([field.A, field.B]).which_exist(),
        "objects-predicate-alone": lambda: (
            Triples.to_node([field.A]).with_predicate(field.topic).which_exist()
        ),
        "objects-none": lambda: Triples.to_node([]).from_graphs("urn:graph:a").which_exist(),
        "predicates-none": lambda: (
            Triples.for_predicate([]).from_graphs("urn:graph:a").which_exist()
        ),
        "predicates-to-node": lambda: (
            Triples.to_node(entity.p1).with_predicate([field.a, field.b]).which_exist()
        ),
        "which-exist": lambda: Triples.to_node([field.A]).from_graphs("urn:graph:a").which_exist(),
        "exists": lambda: Triples.to_node([field.A]).from_graphs("urn:graph:a").exists(),
    },
)
refused(
    "triples.terms",
    {
        "two-lists": lambda: Triples.to_node([field.A]).with_predicate([field.b]),
        "exec": lambda: Triples.to_node([field.A]).from_graphs("urn:graph:a"),
        "predicates-alone": lambda: Triples.for_predicate([field.a]).which_exist(),
        "one-term": lambda: Triples.to_node(field.A).from_graphs("urn:graph:a").which_exist(),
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
        "update": lambda: OntologyGraph.update(version="1.1.0").for_id("urn:graph:o"),
        "update-replace": lambda: (
            OntologyGraph.update(version="1.1.0").for_id("urn:graph:o").replace_content(turtle(""))
        ),
        "update-patch": lambda: (
            OntologyGraph.update(version="1.1.0")
            .for_id("urn:graph:o")
            .patch_content(
                insert=turtle("<urn:a> <urn:b> 1 ."),
                delete=turtle("<urn:a> <urn:b> 2 ."),
                content_hash="h",
            )
        ),
        "update-unset": lambda: ComponentsGraph.update(attributed_to=None).for_id("urn:graph:c"),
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
        "records": lambda: NamedGraph.select(
            NamedGraph.name, NamedGraph.content_hash, NamedGraph.modified
        ),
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
        "registry": lambda: NamedGraph.update().for_id(graphs.registry),
        "upsert": lambda: DraftGraph.upsert(),
        "delete-all": lambda: DraftGraph.delete_all(),
        "delete-where": lambda: DraftGraph.delete_where(DraftGraph.name.is_defined()),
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
        heading: One[str] = prop(min_count=0)


def higher_max() -> None:
    class HigherMax(Person):
        name: Many[str] = prop(max_count=2)  # type: ignore[assignment]


def other_datatype() -> None:
    class OtherDatatype(Section):
        position: One[int] = prop(datatype=xsd.decimal)


def other_path() -> None:
    class OtherPath(Section):
        heading: One[str] = prop(field.otherHeading)


def other_shape() -> None:
    class OtherShape(Person):
        best_friend: One[Pet] = prop()  # type: ignore[assignment]


def wider_kind() -> None:
    class WiderKind(Person):
        name: One[str] = prop(node_kind=sh.IRIOrLiteral)


def not_owned() -> None:
    class NotOwned(Section):
        subsections: Many[Section] = prop(owned=False)


def now_a_list() -> None:
    class NowAList(Person):
        nick_names: Ordered[str] = prop()


def deactivates() -> None:
    class Deactivates(Person):
        hobby: One[str] = prop(deactivated=True)


def same_path() -> None:
    class SamePath(Person):
        pastime: One[str] = prop("https://example.org/props/hobby")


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
    },
)


def dollar_label() -> None:
    class DollarLabel(Shape):
        price: One[Any] = prop(field.x5, label="$price")


def and_label() -> None:
    class AndLabel(Shape):
        and_: One[Any] = prop(field.x6)


refused("shape.labels", {"dollar": dollar_label, "and": and_label})


def list_with_shape() -> None:
    class BadListShape(Shape):
        items: Ordered[Node] = prop(field.x1, shape=Person)


def list_with_datatype() -> None:
    class BadListDatatype(Shape):
        items: Ordered[str] = prop(field.x2, datatype=xsd.string)


def list_with_max_count() -> None:
    class BadListMaxCount(Shape):
        items: Ordered[str] = prop(field.x3, max_count=3)


def list_with_node_kind() -> None:
    class BadListNodeKind(Shape):
        items: Ordered[Any] = prop(field.x4, node_kind=sh.IRI)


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
        parts: Many[Node] = prop(field.x7, owned=True)


refused("shape.owned-refusals", {"without-shape": owns_nothing})


def bad_path() -> None:
    class BadPath(Shape):
        bad: One[str] = prop("field:a/not an iri")


def relative_path() -> None:
    class RelativePath(Shape):
        bad: One[str] = prop(Node("not an iri"))


def unclosed_path() -> None:
    class UnclosedPath(Shape):
        bad: One[str] = prop("(field:a/field:b")


refused(
    "shape.paths",
    {"empty-step": bad_path, "no-iri": relative_path, "unclosed": unclosed_path},
)
