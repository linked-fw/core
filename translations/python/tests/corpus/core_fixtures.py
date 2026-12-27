"""The queries core's own suites run, which the corpus takes over."""

from datetime import UTC, datetime
from typing import Any

from fixtures import entity
from fixtures.people import Dog, Employee, Person
from linked import (
    UNSET,
    Expr,
    FieldSet,
    change,
    get_query_context,
    set_query_context,
)
from linked.select import Select

from . import cases


class NameCard:
    query = Person.select(lambda p: {"name": p.name})


class NameFieldSetCard:
    query = FieldSet.for_(Person, lambda p: p.name)


def friends_named_as(name: str) -> Select[Any, Any]:
    """People with a friend called as the node known as `name`."""
    set_query_context("user", entity.p3)
    return Person.select(lambda p: p.name).where(
        lambda p: p.friends.some(lambda f: f.name.equals(get_query_context(name, Person).name))
    )


cases(
    "fixtures.queries",
    {
        # Fields
        "select-name": lambda: Person.select(lambda p: p.name),
        "select-friends": lambda: Person.select(lambda p: p.friends),
        "select-birth-date": lambda: Person.select(lambda p: p.birth_date),
        "select-is-real-person": lambda: Person.select(lambda p: p.is_real_person),
        "select-by-id": lambda: Person.select(lambda p: p.name).for_(entity.p1),
        "select-by-id-reference": lambda: Person.select(lambda p: p.name).for_(entity.p1),
        "select-non-existing": lambda: Person.select(lambda p: p.name).for_(
            "https://does.not/exist"
        ),
        "select-undefined-only": lambda: Person.select(lambda p: [p.hobby, p.best_friend]).for_(
            entity.p3
        ),
        "select-friends-name": lambda: Person.select(lambda p: p.friends.name),
        "select-nested-friends-name": lambda: Person.select(lambda p: p.friends.friends.name),
        "select-multiple-paths": lambda: Person.select(
            lambda p: [p.name, p.friends, p.best_friend.name]
        ),
        "select-best-friend-name": lambda: Person.select(lambda p: p.best_friend.name),
        "select-best-friend-only": lambda: Person.select(lambda p: p.best_friend),
        "select-deep-nested": lambda: Person.select(
            lambda p: p.friends.best_friend.best_friend.name
        ),
        "select-all-properties": lambda: Person.select_all(),
        "select-all": lambda: Person.select(),
        "select-all-employee-properties": lambda: Employee.select_all(),
        "select-shape-set-as": lambda: Person.select(lambda p: p.pets.as_(Dog).guard_dog_level),
        "select-shape-as": lambda: Person.select(lambda p: p.first_pet.as_(Dog).guard_dog_level),
        "select-non-existing-multiple": lambda: Person.select(lambda p: [p.best_friend, p.friends]),
        "select-one": lambda: (
            Person.select(lambda p: p.name).where(lambda p: p.id.equals(entity.p1)).one()
        ),
        "select-duplicate-paths": lambda: Person.select(
            lambda p: [p.best_friend.name, p.best_friend.hobby, p.best_friend.is_real_person]
        ),
        "nested-object-property": lambda: Person.select(lambda p: p.friends.best_friend),
        "nested-object-property-single": lambda: Person.select(lambda p: p.friends.best_friend),
        "custom-result-equals-boolean": lambda: Person.select(
            lambda p: {"isBestFriend": p.best_friend.equals(entity.p3)}
        ),
        "custom-result-num-friends": lambda: Person.select(
            lambda p: {"numFriends": p.friends.size()}
        ),
        "count-friends": lambda: Person.select(lambda p: p.friends.size()),
        "count-nested-friends": lambda: Person.select(lambda p: p.friends.friends.size()),
        "count-label": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"numFriends": f.friends.size()})
        ),
        # Filters in fields
        "where-friends-name-equals": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa"))
        ),
        "where-friends-name-equals-chained": lambda: Person.select(
            lambda p: p.friends.where(lambda f: f.name.equals("Moa")).name
        ),
        "where-hobby-equals": lambda: Person.select(
            lambda p: p.hobby.where(lambda hobby: hobby.equals("Jogging"))
        ),
        "where-and": lambda: Person.select(
            lambda p: p.friends.where(
                lambda f: f.name.equals("Moa").and_(f.hobby.equals("Jogging"))
            )
        ),
        "where-or": lambda: Person.select(
            lambda p: p.friends.where(
                lambda f: f.name.equals("Jinx").or_(f.hobby.equals("Jogging"))
            )
        ),
        "where-and-or-and": lambda: Person.select(
            lambda p: p.friends.where(
                lambda f: (
                    f.name.equals("Jinx").or_(f.hobby.equals("Jogging")).and_(f.name.equals("Moa"))
                )
            )
        ),
        "where-and-or-and-nested": lambda: Person.select(
            lambda p: p.friends.where(
                lambda f: f.name.equals("Jinx").or_(
                    f.hobby.equals("Jogging").and_(f.name.equals("Moa"))
                )
            )
        ),
        # Conditions
        "where-best-friend-equals": lambda: Person.select().where(
            lambda p: p.best_friend.equals(entity.p3)
        ),
        "select-where-name-semmy": lambda: Person.select().where(lambda p: p.name.equals("Semmy")),
        "where-some-implicit": lambda: Person.select().where(
            lambda p: p.friends.name.equals("Moa")
        ),
        "where-some-explicit": lambda: Person.select().where(
            lambda p: p.friends.some(lambda f: f.name.equals("Moa"))
        ),
        "where-every": lambda: Person.select().where(
            lambda p: p.friends.every(lambda f: f.name.equals("Moa").or_(f.name.equals("Jinx")))
        ),
        "where-none": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.friends.none(lambda f: f.hobby.equals("Chess"))
        ),
        "where-some-not": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.friends.some(lambda f: f.hobby.equals("Chess")).not_()
        ),
        "where-equals-not": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.name.equals("Alice").not_()
        ),
        "where-none-and-equals": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.friends.none(lambda f: f.hobby.equals("Chess")).and_(p.name.equals("Bob"))
        ),
        "where-neq": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.name.not_equals("Alice")
        ),
        "where-hobby-one-of": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.hobby.one_of(["Chess", "Go"])
        ),
        "where-hobby-not-one-of": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.hobby.not_one_of(["Golf"])
        ),
        "where-best-friend-one-of": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.best_friend.one_of([entity.p1, entity.p2])
        ),
        "where-expr-default-to": lambda: Person.select().where(
            lambda p: p.hobby.default_to("none").equals("none")
        ),
        "where-expr-if-then": lambda: Person.select().where(
            lambda p: Expr.if_then(p.name.equals("Quinn"), "quinn", p.hobby.str()).equals("quinn")
        ),
        "where-expr-not": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.name.equals("Alice").and_(p.hobby.equals("Chess")).not_()
        ),
        "where-sequences": lambda: Person.select().where(
            lambda p: p.friends.some(lambda f: f.name.equals("Jinx")).and_(p.name.equals("Semmy"))
        ),
        "outer-where": lambda: Person.select(lambda p: p.friends).where(
            lambda p: p.name.equals("Semmy")
        ),
        "where-with-context": lambda: Person.select(lambda p: p.name).where(
            lambda p: p.best_friend.equals(get_query_context("user"))
        ),
        "where-with-context-path": lambda: friends_named_as("user"),
        "count-equals": lambda: Person.select().where(lambda p: p.friends.size().equals(2)),
        "outer-where-limit": lambda: (
            Person.select(lambda p: p.name)
            .where(lambda p: p.name.equals("Semmy").or_(p.name.equals("Moa")))
            .limit(1)
        ),
        "outer-where-different-props-or": lambda: Person.select(lambda p: [p.name, p.hobby]).where(
            lambda p: p.name.equals("Jinx").or_(p.hobby.equals("Jogging"))
        ),
        "where-root-is-iri": lambda: Person.select(lambda p: p.name).where(lambda p: p.id.is_iri()),
        # Nested selects
        "sub-select-single-prop": lambda: Person.select(
            lambda p: p.best_friend.select(lambda m: {"name": m.name})
        ),
        "sub-select-plural-custom": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"name": f.name, "hobby": f.hobby})
        ),
        "double-nested-sub-select": lambda: Person.select(
            lambda p: p.friends.select(lambda f: f.best_friend.select(lambda m: {"name": m.name}))
        ),
        "sub-select-all-properties": lambda: Person.select(lambda p: p.friends.select_all()),
        "sub-select-all-properties-single": lambda: Person.select(
            lambda p: p.best_friend.select_all()
        ),
        "sub-select-all-primitives": lambda: Person.select(
            lambda p: p.best_friend.select(lambda m: [m.name, m.birth_date, m.is_real_person])
        ),
        "sub-select-array": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.name, f.hobby])
        ),
        "nested-queries2": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: [f.first_pet, f.best_friend.select(lambda m: {"name": m.name})]
            )
        ),
        "plural-filtered-nested-sub-select": lambda: Person.select(
            lambda p: p.plural_test_prop.where(lambda m: m.name.equals("Moa")).select(
                lambda m: [m.name, m.friends.select(lambda f: [f.name, f.hobby])]
            )
        ),
        "nested-filtered-sub-selects": lambda: Person.select(
            lambda p: p.plural_test_prop.where(lambda m: m.name.equals("Moa")).select(
                lambda m: [
                    m.name,
                    m.friends.where(lambda f: f.name.equals("Jinx")).select(
                        lambda f: [f.name, f.hobby]
                    ),
                ]
            )
        ),
        "triple-nested-sub-select": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: f.best_friend.select(
                    lambda m: m.friends.select(lambda ff: {"name": ff.name, "hobby": ff.hobby})
                )
            )
        ),
        "double-nested-singular-plural": lambda: Person.select(
            lambda p: p.best_friend.select(
                lambda m: m.friends.select(lambda f: {"name": f.name, "hobby": f.hobby})
            )
        ),
        "double-nested-plural-singular": lambda: Person.select(
            lambda p: p.friends.select(
                lambda f: f.best_friend.select(
                    lambda m: {"name": m.name, "isReal": m.is_real_person}
                )
            )
        ),
        "sub-select-array-of-paths": lambda: Person.select(
            lambda p: p.friends.select(lambda f: [f.name, f.hobby, f.birth_date])
        ),
        "sub-select-singular-array-paths": lambda: Person.select(
            lambda p: p.best_friend.select(lambda m: [m.name, m.hobby, m.is_real_person])
        ),
        "sub-select-with-count": lambda: Person.select(
            lambda p: p.friends.select(lambda f: {"name": f.name, "numFriends": f.friends.size()})
        ),
        "mixed-path-and-sub-select": lambda: Person.select(
            lambda p: [p.name, p.friends.select(lambda f: {"name": f.name, "hobby": f.hobby})]
        ),
        "multiple-sub-selects-in-array": lambda: Person.select(
            lambda p: [
                p.friends.select(lambda f: {"name": f.name}),
                p.best_friend.select(lambda m: {"hobby": m.hobby}),
            ]
        ),
        "sub-select-with-one": lambda: (
            Person.select(lambda p: p.friends.select(lambda f: {"name": f.name, "hobby": f.hobby}))
            .where(lambda p: p.id.equals(entity.p1))
            .one()
        ),
        "sub-select-all-plural": lambda: Person.select(lambda p: p.friends.select_all()),
        "sub-select-all-singular": lambda: Person.select(lambda p: p.best_friend.select_all()),
        "employee-sub-select": lambda: Employee.select(
            lambda p: p.best_friend.select(lambda m: {"name": m.name, "dept": m.department})
        ),
        "preload-best-friend": lambda: Person.select(lambda p: p.best_friend.preload_for(NameCard)),
        "preload-best-friend-with-field-set": lambda: Person.select(
            lambda p: p.best_friend.preload_for(NameFieldSetCard)
        ),
        "query-builder-preload": lambda: Person.select(lambda p: p.name).preload(
            lambda p: p.best_friend, NameCard
        ),
        # Sorting
        "sort-by-asc": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.name),
        "sort-by-desc": lambda: Person.select(lambda p: p.name).order_by(lambda p: p.name, "DESC"),
        # Leaving out
        "minus-shape": lambda: Person.select(lambda p: p.name).minus(Employee),
        "minus-root-is-blank": lambda: Person.select(lambda p: p.name).minus(
            lambda p: p.id.is_blank()
        ),
        "minus-condition": lambda: Person.select(lambda p: p.name).minus(
            lambda p: p.hobby.equals("Chess")
        ),
        "minus-chained": lambda: (
            Person.select(lambda p: p.name).minus(Employee).minus(lambda p: p.hobby.equals("Chess"))
        ),
        "minus-multi-property": lambda: Person.select(lambda p: p.name).minus(
            lambda p: [p.hobby, p.nick_names]
        ),
        "minus-nested-path": lambda: Person.select(lambda p: p.name).minus(
            lambda p: p.best_friend.name
        ),
        "minus-mixed": lambda: Person.select(lambda p: p.name).minus(
            lambda p: [p.hobby, p.best_friend.name]
        ),
        "minus-single-property": lambda: Person.select(lambda p: p.name).minus(lambda p: p.hobby),
        # Computed values
        "expr-strlen": lambda: Person.select(lambda p: p.name.strlen()),
        "expr-custom-key": lambda: Person.select(lambda p: {"nameLen": p.name.strlen()}),
        "expr-nested-path": lambda: Person.select(lambda p: p.best_friend.name.ucase()),
        "expr-multiple": lambda: Person.select(lambda p: [p.name, p.name.strlen()]),
        "where-expr-strlen": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: p.name.strlen().gt(5)
        ),
        "where-expr-arithmetic": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: (p.name.strlen() + 10).lt(100)
        ),
        "where-expr-and-chain": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: p.name.strlen().gt(5).and_(p.name.strlen().lt(20))
        ),
        "where-expr-mixed": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: p.name.equals("Bob").and_(p.name.strlen().gt(3))
        ),
        "where-expr-nested-path": lambda: Person.select(lambda p: {"name": p.name}).where(
            lambda p: p.best_friend.name.strlen().gt(3)
        ),
        "where-expr-with-projection": lambda: Person.select(
            lambda p: {"name": p.name, "nameLen": p.name.strlen()}
        ).where(lambda p: p.name.strlen().gt(2)),
        # Mutations
        "update-simple": lambda: Person.update(hobby="Chess").for_(entity.p1),
        "create-simple": lambda: Person.create(name="Test Create", hobby="Chess"),
        "create-with-friends": lambda: Person.create(
            name="Test Create", friends=[entity.p2, Person(name="New Friend")]
        ),
        "create-with-fixed-id": lambda: Person.create(
            id=entity["fixed-id"], name="Fixed", best_friend=entity["fixed-id-2"]
        ),
        "delete-single": lambda: Person.delete(entity["to-delete"]),
        "delete-single-ref": lambda: Person.delete(entity["to-delete"]),
        "delete-multiple": lambda: Person.delete([entity["to-delete-1"], entity["to-delete-2"]]),
        "delete-multiple-full": lambda: Person.delete(
            [entity["to-delete-1"], entity["to-delete-2"]]
        ),
        "delete-all": lambda: Person.delete_all(),
        "delete-where": lambda: Person.delete_where(lambda p: p.hobby.equals("Chess")),
        "delete-all-builder": lambda: Person.delete_all(),
        "delete-where-builder": lambda: Person.delete_where(lambda p: p.hobby.equals("Chess")),
        "where-expr-delete-builder": lambda: Person.delete_where(lambda p: p.name.strlen().gt(3)),
        "update-overwrite-set": lambda: Person.update(friends=[entity.p2]).for_(entity.p1),
        "update-unset-single-undefined": lambda: Person.update(hobby=UNSET).for_(entity.p1),
        "update-unset-single-null": lambda: Person.update(hobby=None).for_(entity.p1),
        "update-unset-multi-undefined": lambda: Person.update(friends=UNSET).for_(entity.p1),
        "update-overwrite-nested": lambda: Person.update(best_friend=Person(name="Bestie")).for_(
            entity.p1
        ),
        "update-pass-id-references": lambda: Person.update(best_friend=entity.p2).for_(entity.p1),
        "update-add-remove-multi": lambda: Person.update(
            friends=change(add=[entity.p2], remove=[entity.p3])
        ).for_(entity.p1),
        "update-remove-multi": lambda: Person.update(friends=change(remove=[entity.p2])).for_(
            entity.p1
        ),
        "update-add-remove-same": lambda: Person.update(
            friends=change(add=[entity.p2], remove=[entity.p3])
        ).for_(entity.p1),
        "update-nested-with-predefined-id": lambda: Person.update(
            best_friend=Person(id=entity["p3-best-friend"], name="Bestie")
        ).for_(entity.p1),
        "update-birth-date": lambda: Person.update(
            birth_date=datetime(2020, 1, 1, tzinfo=UTC)
        ).for_(entity.p1),
        "update-for-all": lambda: Person.update(hobby="Chess").for_all(),
        "update-where": lambda: Person.update(hobby="Archived").where(
            lambda p: p.hobby.equals("Chess")
        ),
        "update-expr-callback": lambda: Dog.update(
            lambda p: {"guard_dog_level": p.guard_dog_level + 1}
        ).for_(entity.d1),
        "update-expr-now": lambda: Person.update(birth_date=Expr.now()).for_(entity.p1),
        "update-expr-traversal": lambda: Person.update(
            lambda p: {"hobby": p.best_friend.name.ucase()}
        ).for_(entity.p1),
        "update-expr-shared-traversal": lambda: Person.update(
            lambda p: {"name": p.best_friend.name.ucase(), "hobby": p.best_friend.hobby.lcase()}
        ).for_(entity.p1),
        "where-expr-update-builder": lambda: Person.update(hobby="Archived").where(
            lambda p: p.name.strlen().gt(3)
        ),
    },
)
