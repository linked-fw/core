"""Selecting, sorting and paging."""

from fixtures import entity
from fixtures.field_notes import Article, Notice, PressReleaseShape, Route, Topic, field
from fixtures.inventory import Part
from fixtures.path_node import PathNode
from fixtures.people import Dog, Employee, Metric, Person
from linked import FieldSet, Node, shape_by_iri
from linked.ontologies import graphs

from . import cases, refused

cases(
    "select.fields",
    {
        "none": lambda: Person.select(),
        "literal": lambda: Person.select(lambda p: p.name),
        "literal-array": lambda: Person.select(lambda p: [p.name]),
        "literals": lambda: Person.select(
            lambda p: [p.hobby, p.name, p.birth_date, p.is_real_person]
        ),
        "literal-set": lambda: Person.select(lambda p: p.nick_names),
        "relation": lambda: Person.select(lambda p: p.best_friend),
        "relation-set": lambda: Person.select(lambda p: p.friends),
        "nested": lambda: Person.select(lambda p: p.best_friend.name),
        "nested-set": lambda: Person.select(lambda p: p.friends.name),
        "deep": lambda: Person.select(lambda p: p.friends.best_friend.best_friend.name),
        "mixed": lambda: Person.select(
            lambda p: [p.name, p.friends, p.best_friend.name, p.friends.friends.name]
        ),
        "same-relation": lambda: Person.select(lambda p: [p.best_friend.name, p.best_friend.hobby]),
        "duplicate": lambda: Person.select(lambda p: [p.name, p.name]),
        "subject": lambda: Person.select(lambda p: [p.id, p.name]),
        "every-datatype": lambda: Metric.select(
            lambda p: [p.score, p.rating, p.views, p.count, p.joined_on, p.scores]
        ),
        "complex-paths": lambda: PathNode.select(
            lambda p: [
                p.friend_name,
                p.contact,
                p.known_by_name,
                p.report_names,
                p.knows_chain_names,
                p.maybe_known_names,
            ]
        ),
        "path-forms": lambda: Route.select(
            lambda p: [
                p.iri,
                p.prefixed,
                p.sequence,
                p.alternative,
                p.previous.iri,
                p.zero_or_more,
                p.negated.previous,
                p.grouped,
                p.bracketed,
            ]
        ),
        "list": lambda: Article.select(lambda p: [p.keywords, p.contributors, p.references]),
        "list-nested": lambda: Article.select(lambda p: p.related.keywords),
        "inherited": lambda: PressReleaseShape.select(
            lambda p: [p.title, p.code, p.contacts, p.author.name]
        ),
        "root-shape-properties": lambda: Person.select(lambda p: [p.label, p.type]),
        "empty-list": lambda: Person.select(lambda p: []),
    },
)

cases(
    "select.object",
    {
        "names": lambda: Person.select(lambda p: {"title": p.name, "pastime": p.hobby}),
        "same-name": lambda: Person.select(lambda p: {"name": p.name}),
        "nested": lambda: Person.select(
            lambda p: {"friendName": p.best_friend.name, "names": p.friends.name}
        ),
        "relation": lambda: Person.select(lambda p: {"friend": p.best_friend, "all": p.friends}),
        "subject": lambda: Person.select(lambda p: {"person": p.id, "name": p.name}),
        "key-order": lambda: Person.select(
            lambda p: {"z": p.name, "a": p.hobby, "m": p.birth_date}
        ),
        "unusual-keys": lambda: Person.select(
            lambda p: {
                "first name": p.name,
                "größe": p.hobby,
                "a.b": p.birth_date,
                '"q"': p.is_real_person,
            }
        ),
    },
)

cases(
    "select.size",
    {
        "relation": lambda: Person.select(lambda p: p.friends.size()),
        "literal": lambda: Person.select(lambda p: p.nick_names.size()),
        "nested": lambda: Person.select(lambda p: p.friends.friends.size()),
        "named": lambda: Person.select(lambda p: {"numFriends": p.friends.size()}),
        "subselect": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"name": f.name, "numFriends": f.friends.size()})
        ),
        "two": lambda: Person.select(
            lambda p: {"friends": p.friends.size(), "nicks": p.nick_names.size()}
        ),
        "label": lambda: Person.select(lambda p: p.friends.size()),
    },
)

cases(
    "select.sort",
    {
        "ascending": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.name),
        "descending": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.name, "DESC"),
        "several": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: [p.hobby, p.name], "DESC"
        ),
        "nested": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.best_friend.name),
        "relation": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.best_friend),
        "subject": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.id),
        "subject-last": lambda: Person.select(lambda p: p.name).order_by(lambda p: [p.name, p.id]),
        "filtered-class-relation": lambda: Article.select(lambda p: p.title).order_by(
            lambda p: p.topics.as_(Topic).where(lambda t: t.name.equals("Birds")).name
        ),
        "old-name": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.name, "DESC"),
        "expression": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: p.hobby.strlen(), "DESC"
        ),
        "expression-and-path": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: [p.hobby.lcase(), p.name]
        ),
        "filtered": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: p.friends.where(lambda f: f.name.equals("Anna")).hobby
        ),
        "filtered-second": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: p.best_friend.friends.where(lambda f: f.name.equals("Anna")).hobby, "DESC"
        ),
        "filtered-and": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: (
                p.friends.where(
                    lambda f: f.name.equals("Anna").and_(f.hobby.equals("Chess"))
                ).birth_date
            )
        ),
        "filtered-cast": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: p.pets.as_(Dog).where(lambda pet: pet.guard_dog_level.gt(1)).guard_dog_level
        ),
        "cast": lambda: Person.select(lambda p: p.name).order_by(
            lambda p: p.first_pet.as_(Dog).guard_dog_level
        ),
        "replaced": lambda: (
            Person.select(lambda p: p.name).order_by(lambda p: p.hobby).order_by(lambda p: p.name)
        ),
    },
)
refused(
    "select.sort",
    {
        "aggregate": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.friends.size()),
        "string": lambda: Person.select(lambda p: p.name).order_by(lambda p: "name"),  # type: ignore[arg-type, return-value]
        "nothing": lambda: Person.select(lambda p: p.name).order_by(lambda p: []),
    },
)

cases(
    "select.paging",
    {
        "limit": lambda: Person.select(lambda p: p.name).limit(10),
        "offset": lambda: Person.select(lambda p: p.name).offset(20),
        "both": lambda: Person.select(lambda p: p.name).offset(20).limit(10),
        "zero": lambda: Person.select(lambda p: p.name).limit(0).offset(0),
        "last-wins": lambda: Person.select(lambda p: p.name).limit(10).limit(3),
    },
)
refused(
    "select.paging",
    {
        "limit-negative": lambda: Person.select(lambda p: p.name).limit(-1),
        "limit-fraction": lambda: Person.select(lambda p: p.name).limit(1.5),  # type: ignore[arg-type]
        "offset-negative": lambda: Person.select(lambda p: p.name).offset(-1),
    },
)

cases(
    "select.nested-paging",
    {
        "limit": lambda: Person.select(lambda p: p.friends.select(lambda f: f.name).limit(3)),
        "limit-offset": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).limit(3).offset(6)
        ),
        "order-label": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).order_by(lambda f: f.name)
        ),
        "order-direction": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).order_by(lambda f: f.hobby, "DESC")
        ),
        "order-list": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).order_by(
                lambda f: [f.hobby, f.name], "DESC"
            )
        ),
        "order-callback": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).order_by(lambda f: f.birth_date, "DESC")
        ),
        "order-callback-list": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).order_by(lambda f: [f.hobby, f.name])
        ),
        "everything": lambda: Person.select(
            lambda p: {
                "top": p.friends.where(lambda f: f.hobby.equals("Chess"))
                .select(lambda f: {"name": f.name, "friends": f.friends.size()})
                .order_by(lambda f: f.name, "DESC")
                .limit(5)
                .offset(10)
            }
        ),
        "two-levels": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: [
                    f.name,
                    f.friends.select(lambda ff: ff.name).order_by(lambda ff: ff.name).limit(2),
                ]
            ).limit(4)
        ),
        "zero": lambda: Person.select(lambda p: p.friends.select(lambda f: f.name).limit(0)),
    },
)
refused(
    "select.nested-paging",
    {
        "order-path": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).order_by(lambda f: f.best_friend.name)
        ),
        "order-filtered": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).order_by(
                lambda f: f.friends.where(lambda g: g.name.equals("Moa"))
            )
        ),
        "order-outer": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).order_by(lambda f: p.name)
        ),
        "limit-negative": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.name).limit(-1)
        ),
    },
)

cases(
    "select.subselect",
    {
        "one": lambda: Person.select(lambda p: p.friends.select(lambda f: f.name)),
        "list": lambda: Person.select(lambda p: p.friends.select(lambda f: [f.name, f.hobby])),
        "single-valued": lambda: Person.select(
            lambda p: p.best_friend.select(lambda m: [m.name, m.hobby])
        ),
        "object": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"name": f.name, "pastime": f.hobby})
        ),
        "named": lambda: Person.select(
            lambda p: {"circle": p.friends.select(lambda f: {"name": f.name})}
        ),
        "nested": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: f.best_friend.select(
                    lambda m: m.friends.select(lambda ff: {"name": ff.name, "hobby": ff.hobby})
                )
            )
        ),
        "siblings": lambda: Person.select(
            lambda p: [
                p.name,
                p.friends.select(lambda f: {"name": f.name}),
                p.best_friend.select(lambda m: m.hobby),
            ]
        ),
        "nested-path-inside": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.best_friend.name, f.pets])
        ),
        "after-path": lambda: Person.select(
            lambda p: p.best_friend.friends.select(lambda f: f.name)
        ),
        "empty": lambda: Person.select(lambda p: p.friends.select()),
        "absent-items": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.name, None, None, f.hobby])
        ),
        "member-itself": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"friend": f.id, "name": f.name})
        ),
        "across-packages": lambda: Article.select(
            lambda p: p.author.select(lambda m: [m.name, m.best_friend.name])
        ),
        "subclass": lambda: Employee.select(
            lambda p: p.best_friend.select(lambda m: {"name": m.name, "dept": m.department})
        ),
        "twice": lambda: Person.select(
            lambda p: {
                "names": p.friends.select(lambda f: [f.name]),
                "hobbies": p.friends.select(lambda f: [f.hobby]),
            }
        ),
        "twice-filtered": lambda: Person.select(
            lambda p: {
                "players": p.friends.where(lambda f: f.hobby.equals("Chess")).select(
                    lambda f: [f.name]
                ),
                "others": p.friends.where(lambda f: f.hobby.equals("Jogging")).select(
                    lambda f: [f.name]
                ),
            }
        ),
    },
)
refused(
    "select.subselect",
    {
        "outer-relation": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.name, p.best_friend])
        ),
        "outer-set": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.name, p.nick_names])
        ),
        "outer-node": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"name": f.name, "of": p})
        ),
        "outer-size": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"name": f.name, "n": p.friends.size()})
        ),
    },
)

cases(
    "select.all",
    {
        "shape": lambda: Person.select_all(),
        "subclass": lambda: Employee.select_all(),
        "three-levels": lambda: PressReleaseShape.select_all(),
        "builder": lambda: Metric.select(lambda p: p.score).select_all(),
        "relation": lambda: Person.select(lambda p: p.best_friend.select_all()),
        "relation-set": lambda: Person.select(lambda p: p.friends.select_all()),
        "cast": lambda: Person.select(lambda p: p.pets.as_(Dog).select_all()),
        "filtered": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa")).select_all()
        ),
        "no-properties": lambda: Part.select_all(),
    },
)


class PersonCard:
    """A component: something that says what it needs of a person."""

    query = Person.select(lambda p: {"name": p.name, "hobby": p.hobby})


class FieldSetCard:
    query = FieldSet.for_(Person, lambda p: [p.name, p.hobby])


cases(
    "select.preload",
    {
        "field": lambda: Person.select(lambda p: [p.hobby, p.best_friend.preload_for(PersonCard)]),
        "field-set": lambda: Person.select(lambda p: p.friends.preload_for(PersonCard)),
        "field-min": lambda: Person.select(
            lambda p: p.best_friend.preload_for(
                Person.select(lambda p: {"first": p.nick_names.min()})
            )
        ),
        "fieldset-component": lambda: Person.select(
            lambda p: p.best_friend.preload_for(FieldSetCard)
        ),
        "builder": lambda: Person.select(lambda p: p.name).preload(
            lambda p: p.best_friend, PersonCard
        ),
        "builder-two": lambda: (
            Person.select()
            .preload(lambda p: p.friends, PersonCard)
            .preload(lambda p: p.best_friend, PersonCard)
            .select(lambda p: p.name)
        ),
        "builder-alone": lambda: Person.select().preload(lambda p: p.best_friend, PersonCard),
        "filtered": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.hobby.equals("Chess")).preload_for(PersonCard)
        ),
    },
)

cases(
    "select.type",
    {
        "subject": lambda: Person.select(lambda p: [p.name, p.types()]),
        "named": lambda: Person.select(lambda p: {"kind": p.types()}),
        "nested": lambda: Person.select(lambda p: [p.best_friend.types(), p.friends.types()]),
        "subselect": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.name, f.types()])
        ),
        "label": lambda: Person.select(["name", "$type"]),
        "where": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.types().equals(field.Topic)
        ),
        "where-both": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.types().equals(field.A).and_(p.types().equals(field.B))
        ),
        "where-not": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.types().equals(field.Topic).not_()
        ),
        "where-some": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.types().some(lambda type_: type_.id.one_of([field.A, field.B]))
        ),
        "where-none": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.types().none(lambda type_: type_ == field.Topic)
        ),
        "where-nested": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.friends.types().equals(field.Topic)
        ),
        "where-in-quantifier": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.friends.some(
                lambda f: f.types().equals(field.Topic).and_(f.name.equals("Moa"))
            )
        ),
        "sort": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.best_friend.types()),
    },
)

cases(
    "select.inline-filter",
    {
        "relation": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa"))
        ),
        "then-path": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa")).name
        ),
        "second-segment": lambda: Person.select(
            lambda p: p.best_friend.friends.where(lambda f: f.name.equals("Moa")).hobby
        ),
        "first-of-three": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa")).best_friend.hobby
        ),
        "subselect": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.hobby.equals("Chess")).select(
                lambda f: [f.name, f.hobby]
            )
        ),
        "nested-subselects": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa")).select(
                lambda f: [
                    f.name,
                    f.friends.where(lambda ff: ff.name.equals("Jinx")).select(
                        lambda ff: {"hobby": ff.hobby}
                    ),
                ]
            )
        ),
        "named": lambda: Person.select(
            lambda p: {"moas": p.friends.where(lambda f: f.name.equals("Moa"))}
        ),
        "and": lambda: Person.select(
            lambda p: p.friends.where(
                lambda f: f.name.equals("Moa").and_(f.hobby.equals("Jogging"))
            )
        ),
        "expression": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.strlen().gt(3)).name
        ),
        "quantifier": lambda: Person.select(
            lambda p: (
                p.friends.where(lambda f: f.friends.some(lambda ff: ff.name.equals("Moa"))).name
            )
        ),
        "literal": lambda: Person.select(
            lambda p: p.hobby.where(lambda hobby: hobby.equals("Jogging"))
        ),
        "literal-nested": lambda: Person.select(
            lambda p: p.best_friend.hobby.where(lambda hobby: hobby.equals("Jogging"))
        ),
        "member-itself": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.id.equals(entity.p2)).name
        ),
        "member-one-of": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.id.one_of([entity.p2, entity.p3])).name
        ),
        "count": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.hobby.equals("Chess")).size()
        ),
        "count-named": lambda: Person.select(
            lambda p: {
                "all": p.friends.size(),
                "moas": p.friends.where(lambda f: f.name.equals("Moa")).size(),
            }
        ),
        "count-second-segment": lambda: Person.select(
            lambda p: p.best_friend.friends.where(lambda f: f.name.equals("Moa")).size()
        ),
        "count-first-segment": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa")).friends.size()
        ),
        "count-subselect": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: {
                    "name": f.name,
                    "moas": f.friends.where(lambda g: g.name.equals("Moa")).size(),
                }
            )
        ),
        "boolean-property": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.is_real_person.and_(f.name.equals("Moa"))).name
        ),
    },
)
refused(
    "select.inline-filter",
    {
        "twice": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa")).friends.where(
                lambda f: f.name.equals("Jinx")
            )
        ),
        "not-a-condition": lambda: Person.select(lambda p: p.friends.where(lambda f: f.name)),  # type: ignore[arg-type, return-value]
        "computed": lambda: Person.select(
            lambda p: {"len": p.hobby.where(lambda h: h.equals("Go")).strlen()}
        ),
    },
)

refused(
    "select.list-refusals",
    {
        "equals": lambda: Article.select(lambda p: p.title).where(lambda p: p.keywords.equals("x")),  # type: ignore[attr-defined]
        "one-of": lambda: Article.select(lambda p: p.title).where(
            lambda p: p.keywords.one_of(["x"])  # type: ignore[attr-defined]
        ),
        "count-distinct": lambda: Article.select(lambda p: p.contributors.count_distinct()),  # type: ignore[attr-defined]
        "select": lambda: Article.select(lambda p: p.contributors.select()),  # type: ignore[attr-defined]
        "where": lambda: Article.select(lambda p: p.contributors.where(lambda c: c.is_iri())),  # type: ignore[attr-defined]
        "as": lambda: Article.select(lambda p: p.contributors.as_(Person)),  # type: ignore[attr-defined]
    },
)

cases(
    "select.minus",
    {
        "shape": lambda: Person.select(lambda p: p.name).minus(Employee),
        "condition": lambda: Person.select(lambda p: p.name).minus(
            lambda p: p.hobby.equals("Chess")
        ),
        "condition-and": lambda: Person.select(lambda p: p.name).minus(
            lambda p: p.hobby.equals("Chess").and_(p.name.equals("Moa"))
        ),
        "condition-quantifier": lambda: Person.select(lambda p: p.name).minus(
            lambda p: p.friends.some(lambda f: f.name.equals("Moa"))
        ),
        "condition-term": lambda: Person.select(lambda p: p.name).minus(lambda p: p.id.is_blank()),
        "property": lambda: Person.select(lambda p: p.name).minus(lambda p: p.hobby),
        "properties": lambda: Person.select(lambda p: p.name).minus(
            lambda p: [p.hobby, p.nick_names]
        ),
        "nested": lambda: Person.select(lambda p: p.name).minus(lambda p: p.best_friend.name),
        "nested-mixed": lambda: Person.select(lambda p: p.name).minus(
            lambda p: [p.hobby, p.best_friend.friends.name]
        ),
        "relation": lambda: Person.select(lambda p: p.name).minus(lambda p: p.friends),
        "inherited": lambda: Employee.select(lambda p: p.name).minus(lambda p: [p.name, p.hobby]),
        "several": lambda: (
            Person.select(lambda p: p.name)
            .minus(Employee)
            .minus(lambda p: p.hobby.equals("Chess"))
            .minus(lambda p: p.friends)
        ),
        "size": lambda: Person.select(lambda p: p.name).minus(lambda p: p.friends.size().gt(1)),
    },
)
refused(
    "select.minus",
    {
        "filtered-path": lambda: Person.select(lambda p: p.name).minus(
            lambda p: p.friends.where(lambda f: f.hobby.equals("Go"))
        ),
    },
)

cases(
    "select.target",
    {
        "reference": lambda: Person.select(lambda p: p.name).for_(entity.p1),
        "string": lambda: Person.select(lambda p: p.name).for_("https://data.example.org/p1"),
        "prefixed": lambda: Person.select(lambda p: p.name).for_("ex:p1"),
        "scheme": lambda: Person.select(lambda p: p.name).for_("urn:person:p1"),
        "reference-not-expanded": lambda: Person.select(lambda p: p.name).for_(Node("ex:p1")),
        "null": lambda: Person.select(lambda p: p.name).for_(None),
        "several": lambda: Person.select(lambda p: p.name).for_all([entity.p1, entity.p2]),
        "several-strings": lambda: Person.select(lambda p: p.name).for_all(["ex:p1", entity.p2]),
        "several-none": lambda: Person.select(lambda p: p.name).for_all([]),
        "one-after-none": lambda: Person.select(lambda p: p.name).for_all([]).for_(entity.p1),
        "all-after-none": lambda: Person.select(lambda p: p.name).for_all([]).for_all(),
        "null-after-none": lambda: Person.select(lambda p: p.name).for_all([]).for_(None),
        "none-first": lambda: Person.select(lambda p: p.name).for_all([]).one(),
        "all-after-one": lambda: Person.select(lambda p: p.name).for_(entity.p1).for_all(),
        "one-after-several": lambda: (
            Person.select(lambda p: p.name).for_all([entity.p1]).for_(entity.p2)
        ),
        "after-null": lambda: Person.select(lambda p: p.name).for_(None).for_(entity.p1),
        "one": lambda: Person.select(lambda p: p.name).one(),
        "one-filtered": lambda: (
            Person.select(lambda p: p.name).where(lambda p: p.id.equals(entity.p1)).one()
        ),
        "one-sorted": lambda: (
            Person.select(lambda p: p.name).order_by(lambda p: p.name, "DESC").one()
        ),
        "one-after-limit": lambda: Person.select(lambda p: p.name).limit(5).one(),
        "null-after-one": lambda: Person.select(lambda p: p.name).for_(entity.p1).for_(None),
        "null-after-several": lambda: (
            Person.select(lambda p: p.name).for_all([entity.p1]).for_(None)
        ),
        "several-after-null": lambda: (
            Person.select(lambda p: p.name).for_(None).for_all([entity.p1])
        ),
        "all-after-null": lambda: Person.select(lambda p: p.name).for_(None).for_all(),
        "one-after-one": lambda: Person.select(lambda p: p.name).for_(entity.p1).for_(entity.p2),
        "several-after-one": lambda: (
            Person.select(lambda p: p.name).for_(entity.p1).for_all([entity.p2])
        ),
        "several-after-several": lambda: (
            Person.select(lambda p: p.name).for_all([entity.p1]).for_all([entity.p2])
        ),
        "all-after-several": lambda: Person.select(lambda p: p.name).for_all([entity.p1]).for_all(),
        "none-after-one": lambda: Person.select(lambda p: p.name).for_(entity.p1).for_all([]),
        "several-repeated": lambda: Person.select(lambda p: p.name).for_all([entity.p1, entity.p1]),
        "several-after-first": lambda: (
            Person.select(lambda p: p.name).one().for_all([entity.p1, entity.p2])
        ),
        "several-first": lambda: (
            Person.select(lambda p: p.name).for_all([entity.p1, entity.p2]).one()
        ),
        "limit-after-one": lambda: Person.select(lambda p: p.name).one().limit(5),
        "all-after-first": lambda: Person.select(lambda p: p.name).limit(5).one().for_all(),
        "for-after-limit": lambda: Person.select(lambda p: p.name).limit(5).for_(entity.p1),
    },
)
refused(
    "select.target",
    {
        "unknown-prefix": lambda: Person.select(lambda p: p.name).for_("nope:p1"),
        "no-iri": lambda: Person.select(lambda p: p.name).for_("p1"),
    },
)

GRAPH = "https://data.example.org/graph"
cases(
    "select.graphs",
    {
        "one": lambda: Person.select(lambda p: p.name).from_(f"{GRAPH}/a"),
        "several": lambda: Person.select(lambda p: p.name).from_(
            [f"{GRAPH}/b", f"{GRAPH}/a", f"{GRAPH}/b"]
        ),
        "portable": lambda: Person.select(lambda p: p.name).from_(
            [
                graphs.default,
                graphs.union,
                graphs.all_ontologies,
                graphs.all_shapes,
                graphs.registry,
            ]
        ),
        "urn": lambda: Person.select(lambda p: p.name).from_("urn:graph:a"),
        "last": lambda: (
            Person.select(lambda p: p.name)
            .from_("urn:graph:a")
            .where(lambda p: p.name.equals("Moa"))
            .order_by(lambda p: p.name)
            .limit(1)
        ),
        "replaced": lambda: (
            Person.select(lambda p: p.name).from_("urn:graph:a").from_("urn:graph:b")
        ),
    },
)
refused(
    "select.graphs",
    {
        "empty": lambda: Person.select(lambda p: p.name).from_([]),
        "relative": lambda: Person.select(lambda p: p.name).from_("graph/a"),
        "spaces": lambda: Person.select(lambda p: p.name).from_(f"{GRAPH} a"),
    },
)

cases(
    "select.cast",
    {
        "set": lambda: Person.select(lambda p: p.pets.as_(Dog).guard_dog_level),
        "same-shape": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.best_friend.as_(Person).name.equals("Moa")
        ),
        "behind-set": lambda: Article.select(lambda a: a.title).where(
            lambda a: a.related.topics.as_(Topic).some(lambda t: t.name.equals("Birds"))
        ),
        "single": lambda: Person.select(lambda p: p.first_pet.as_(Dog).guard_dog_level),
        "inherited-property": lambda: Person.select(lambda p: p.pets.as_(Dog).best_friend),
        "alone": lambda: Person.select(lambda p: p.pets.as_(Dog)),
        "nested": lambda: Person.select(lambda p: p.best_friend.first_pet.as_(Dog).guard_dog_level),
        "to-employee": lambda: Person.select(lambda p: p.friends.as_(Employee).department),
        "deeper-shape": lambda: Article.select(lambda p: p.related.as_(PressReleaseShape).contacts),
        "unrelated-base": lambda: Article.select(lambda p: p.license.as_(Topic).name),
        "subselect": lambda: Person.select(
            lambda p: p.pets.as_(Dog).select(lambda pet: [pet.guard_dog_level, pet.best_friend])
        ),
        "subselect-named": lambda: Person.select(
            lambda p: {"dogs": p.pets.as_(Dog).select(lambda pet: {"level": pet.guard_dog_level})}
        ),
        "filter": lambda: Person.select(
            lambda p: p.pets.as_(Dog).where(lambda pet: pet.guard_dog_level.gt(2)).guard_dog_level
        ),
        "filter-then-subselect": lambda: Person.select(
            lambda p: (
                p.pets.as_(Dog)
                .where(lambda pet: pet.guard_dog_level.gt(2))
                .select(lambda pet: pet.guard_dog_level)
            )
        ),
        "two-casts": lambda: Person.select(
            lambda p: p.best_friend.as_(Employee).first_pet.as_(Dog).guard_dog_level
        ),
        "declaring-shape": lambda: Notice.select(lambda p: p.entries.as_(PressReleaseShape).status),
        "subselect-empty": lambda: Person.select(lambda p: p.pets.as_(Dog).select()),
        "subselect-empty-limit": lambda: Person.select(lambda p: p.pets.as_(Dog).select().limit(2)),
    },
)

cases(
    "select.class-relation",
    {
        "relation": lambda: Article.select(lambda p: [p.topics, p.main_topic]),
        "root-properties": lambda: Article.select(lambda p: [p.topics.label, p.main_topic.label]),
        "path": lambda: Article.select(lambda p: p.topics.as_(Topic).name),
        "path-single": lambda: Article.select(lambda p: p.main_topic.as_(Topic).name),
        "subselect": lambda: Article.select(lambda p: p.topics.as_(Topic).select(lambda t: t.name)),
        "subselect-root": lambda: Article.select(lambda p: p.topics.select(lambda t: t.label)),
        "filter": lambda: Article.select(
            lambda p: p.topics.as_(Topic).where(lambda t: t.name.equals("Birds")).name
        ),
        "quantifier": lambda: Article.select(lambda p: p.title).where(
            lambda p: p.topics.as_(Topic).some(lambda t: t.name.equals("Birds"))
        ),
        "nested-quantifier": lambda: Article.select(lambda p: p.title).where(
            lambda p: p.topics.as_(Topic).some(
                lambda t: t.broader.every(lambda m: m.name.equals("Nature"))
            )
        ),
        "equals": lambda: Article.select(lambda p: p.title).where(
            lambda p: p.topics.equals(field.Topic1)
        ),
        "sort": lambda: Article.select(lambda p: p.title).order_by(
            lambda p: p.topics.as_(Topic).name
        ),
    },
)
refused(
    "select.class-relation",
    {"own-property": lambda: Article.select(lambda p: p.topics.name)},  # type: ignore[attr-defined]
)

cases(
    "select.combinations",
    {
        "subselect-three": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.name, f.hobby, f.birth_date])
        ),
        "subselect-single-three": lambda: Person.select(
            lambda p: p.best_friend.select(lambda m: [m.name, m.hobby, m.is_real_person])
        ),
        "path-and-subselect": lambda: Person.select(
            lambda p: [p.name, p.friends.select(lambda f: {"name": f.name, "hobby": f.hobby})]
        ),
        "two-subselects": lambda: Person.select(
            lambda p: [
                p.friends.select(lambda f: {"name": f.name}),
                p.best_friend.select(lambda m: {"hobby": m.hobby}),
            ]
        ),
        "subselect-one": lambda: (
            Person.select(lambda p: p.friends.select(lambda f: {"name": f.name, "hobby": f.hobby}))
            .where(lambda p: p.id.equals(entity.p1))
            .one()
        ),
        "minus-chain": lambda: (
            Person.select(lambda p: p.name).minus(Employee).minus(lambda p: p.hobby.equals("Chess"))
        ),
        "minus-mixed": lambda: Person.select(lambda p: p.name).minus(
            lambda p: [p.hobby, p.best_friend.name]
        ),
        "computed-named": lambda: Person.select(lambda p: {"nameLen": p.name.strlen()}),
        "computed-nested": lambda: Person.select(lambda p: p.best_friend.name.ucase()),
        "computed-in-list": lambda: Person.select(lambda p: [p.name, p.name.strlen()]),
        "named-where-computed": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: p.name.strlen().gt(5)
        ),
        "named-where-arithmetic": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: (p.name.strlen() + 10).lt(100)
        ),
        "named-where-range": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: p.name.strlen().gt(5).and_(p.name.strlen().lt(20))
        ),
        "named-where-mixed": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: p.name.equals("Bob").and_(p.name.strlen().gt(3))
        ),
        "named-where-nested": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: p.best_friend.name.strlen().gt(3)
        ),
        "computed-field-and-where": lambda: Person.select(
            lambda p: {"name": p.name, "nameLen": p.name.strlen()}
        ).where(lambda p: p.name.strlen().gt(2)),
        "report": lambda: (
            Article.select(
                lambda p: {
                    "title": p.title,
                    "words": p.word_count,
                    "long": p.word_count.gt(1000),
                    "author": p.author.select(
                        lambda m: {"name": m.name, "friends": m.friends.size()}
                    ),
                    "sections": p.sections.where(lambda s: s.position.gt(0))
                    .select(lambda s: [s.heading, s.subsections.select(lambda m: m.heading)])
                    .order_by(lambda s: s.position)
                    .limit(20),
                    "topics": p.topics.as_(Topic).select(lambda t: t.name),
                    "keywords": p.keywords,
                    "best": p.rating.max(),
                }
            )
            .where(
                lambda p: (
                    p.status.one_of(["draft", "published"])
                    .and_(p.author.name.equals("Moa"))
                    .and_(p.title.contains("delta"))
                )
            )
            .minus(lambda p: p.published.equals(False))
            .order_by(lambda p: [p.published_on, p.title.lcase()], "DESC")
            .limit(10)
            .offset(20)
            .from_(["urn:graph:a", "urn:graph:b"])
        ),
    },
)

PERSON = "https://linked.cm/shape/core/Person"
cases(
    "select.builder",
    {
        "labels": lambda: Person.select(["name", "friends"]),
        "shape-iri": lambda: shape_by_iri(PERSON).select(["name"]),
        "iri-callback": lambda: (
            shape_by_iri(PERSON).select(lambda m: m.name).where(lambda m: m.name.equals("Moa"))  # type: ignore[attr-defined]
        ),
        "fieldset": lambda: Person.select(FieldSet.for_(Person, ["name", "friends.name"])),
        "replaced": lambda: Person.select(lambda p: p.name).select(lambda p: p.hobby),
        "where-replaced": lambda: (
            Person.select(lambda p: p.name)
            .where(lambda p: p.name.equals("Moa"))
            .where(lambda p: p.hobby.equals("Chess"))
        ),
        "where-three": lambda: (
            Person.select(lambda p: p.name)
            .where(lambda p: p.name.equals("Moa"))
            .where(lambda p: p.hobby.equals("Chess"))
            .where(lambda p: p.birth_date.is_defined())
        ),
        "where-or": lambda: (
            Person.select(lambda p: p.name)
            .where(lambda p: p.name.equals("Moa"))
            .where(lambda p: p.hobby.equals("Chess").or_(p.hobby.equals("Go")))
        ),
        "where-quantifier": lambda: (
            Person.select(lambda p: p.name)
            .where(lambda p: p.name.equals("Semmy"))
            .where(lambda p: p.friends.some(lambda f: f.name.equals("Jinx")))
        ),
        "everything": lambda: (
            Person.select(lambda p: p.name)
            .from_("urn:graph:a")
            .minus(Employee)
            .order_by(lambda p: p.name)
            .where(lambda p: p.hobby.equals("Chess"))
            .for_all([entity.p1, entity.p2])
            .offset(5)
            .limit(10)
        ),
    },
)
refused(
    "select.builder",
    {
        "unknown-shape": lambda: shape_by_iri("https://example.org/shape/Unknown").select("name"),
        "unknown-label": lambda: Person.select(lambda p: "nope"),  # type: ignore[arg-type, return-value]
        "unknown-property": lambda: Person.select(lambda p: p.nope),  # type: ignore[attr-defined]
        "unknown-nested": lambda: Person.select(lambda p: p.best_friend.nope),  # type: ignore[attr-defined]
    },
)
