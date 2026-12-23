"""The queries core's own suites run, which the corpus takes over."""

from datetime import UTC, datetime

from fixtures import entity
from fixtures.people import Dog, Employee, Person
from linked import UNSET, FieldSet, change, context, fn, set_context
from linked.select import Select

from . import cases


class NameCard:
    query = Person.select(name=Person.name)


class NameFieldSetCard:
    query = FieldSet(Person, Person.name)


def friends_named_as(name: str) -> Select:
    """People with a friend called as the node known as `name`."""
    set_context("user", entity.p3)
    return Person.select(Person.name).where(
        Person.friends.any(Person.name == context(name)[Person.name])
    )


cases(
    "fixtures.queries",
    {
        # Fields
        "select-name": lambda: Person.select(Person.name),
        "select-friends": lambda: Person.select(Person.friends),
        "select-birth-date": lambda: Person.select(Person.birth_date),
        "select-is-real-person": lambda: Person.select(Person.is_real_person),
        "select-by-id": lambda: Person.select(Person.name).for_id(entity.p1),
        "select-by-id-reference": lambda: Person.select(Person.name).for_id(entity.p1),
        "select-non-existing": lambda: Person.select(Person.name).for_id("https://does.not/exist"),
        "select-undefined-only": lambda: Person.select(Person.hobby, Person.best_friend).for_id(
            entity.p3
        ),
        "select-friends-name": lambda: Person.select(Person.friends.name),
        "select-nested-friends-name": lambda: Person.select(Person.friends.friends.name),
        "select-multiple-paths": lambda: Person.select(
            Person.name, Person.friends, Person.best_friend.name
        ),
        "select-best-friend-name": lambda: Person.select(Person.best_friend.name),
        "select-best-friend-only": lambda: Person.select(Person.best_friend),
        "select-deep-nested": lambda: Person.select(Person.friends.best_friend.best_friend.name),
        "select-all-properties": lambda: Person.select_all(),
        "select-all": lambda: Person.select(),
        "select-all-employee-properties": lambda: Employee.select_all(),
        "select-shape-set-as": lambda: Person.select(Person.pets.as_(Dog).guard_dog_level),
        "select-shape-as": lambda: Person.select(Person.first_pet.as_(Dog).guard_dog_level),
        "select-non-existing-multiple": lambda: Person.select(Person.best_friend, Person.friends),
        "select-one": lambda: Person.select(Person.name).where(Person.id == entity.p1).one(),
        "select-duplicate-paths": lambda: Person.select(
            Person.best_friend.name, Person.best_friend.hobby, Person.best_friend.is_real_person
        ),
        "nested-object-property": lambda: Person.select(Person.friends.best_friend),
        "nested-object-property-single": lambda: Person.select(Person.friends.best_friend),
        "custom-result-equals-boolean": lambda: Person.select(
            isBestFriend=Person.best_friend == entity.p3
        ),
        "custom-result-num-friends": lambda: Person.select(numFriends=Person.friends.size()),
        "count-friends": lambda: Person.select(Person.friends.size()),
        "count-nested-friends": lambda: Person.select(Person.friends.friends.size()),
        "count-label": lambda: Person.select(
            Person.friends.select(numFriends=Person.friends.size())
        ),
        # Filters in fields
        "where-friends-name-equals": lambda: Person.select(
            Person.friends.where(Person.name == "Moa")
        ),
        "where-friends-name-equals-chained": lambda: Person.select(
            Person.friends.where(Person.name == "Moa").name
        ),
        "where-hobby-equals": lambda: Person.select(
            Person.hobby.where(lambda hobby: hobby == "Jogging")
        ),
        "where-and": lambda: Person.select(
            Person.friends.where((Person.name == "Moa") & (Person.hobby == "Jogging"))
        ),
        "where-or": lambda: Person.select(
            Person.friends.where((Person.name == "Jinx") | (Person.hobby == "Jogging"))
        ),
        "where-and-or-and": lambda: Person.select(
            Person.friends.where(
                ((Person.name == "Jinx") | (Person.hobby == "Jogging")) & (Person.name == "Moa")
            )
        ),
        "where-and-or-and-nested": lambda: Person.select(
            Person.friends.where(
                (Person.name == "Jinx") | ((Person.hobby == "Jogging") & (Person.name == "Moa"))
            )
        ),
        # Conditions
        "where-best-friend-equals": lambda: Person.select().where(Person.best_friend == entity.p3),
        "select-where-name-semmy": lambda: Person.select().where(Person.name == "Semmy"),
        "where-some-implicit": lambda: Person.select().where(Person.friends.name == "Moa"),
        "where-some-explicit": lambda: Person.select().where(
            Person.friends.any(Person.name == "Moa")
        ),
        "where-every": lambda: Person.select().where(
            Person.friends.all((Person.name == "Moa") | (Person.name == "Jinx"))
        ),
        "where-none": lambda: Person.select(Person.name).where(
            Person.friends.none(Person.hobby == "Chess")
        ),
        "where-some-not": lambda: Person.select(Person.name).where(
            ~Person.friends.any(Person.hobby == "Chess")
        ),
        "where-equals-not": lambda: Person.select(Person.name).where(~(Person.name == "Alice")),
        "where-none-and-equals": lambda: Person.select(Person.name).where(
            Person.friends.none(Person.hobby == "Chess") & (Person.name == "Bob")
        ),
        "where-neq": lambda: Person.select(Person.name).where(Person.name != "Alice"),
        "where-hobby-one-of": lambda: Person.select(Person.name).where(
            Person.hobby.in_(["Chess", "Go"])
        ),
        "where-hobby-not-one-of": lambda: Person.select(Person.name).where(
            Person.hobby.not_in(["Golf"])
        ),
        "where-best-friend-one-of": lambda: Person.select(Person.name).where(
            Person.best_friend.in_([entity.p1, entity.p2])
        ),
        "where-expr-default-to": lambda: Person.select().where(
            Person.hobby.default("none") == "none"
        ),
        "where-expr-if-then": lambda: Person.select().where(
            fn.if_else(Person.name == "Quinn", "quinn", Person.hobby.to_str()) == "quinn"
        ),
        "where-expr-not": lambda: Person.select(Person.name).where(
            ~((Person.name == "Alice") & (Person.hobby == "Chess"))
        ),
        "where-sequences": lambda: Person.select().where(
            Person.friends.any(Person.name == "Jinx") & (Person.name == "Semmy")
        ),
        "outer-where": lambda: Person.select(Person.friends).where(Person.name == "Semmy"),
        "where-with-context": lambda: Person.select(Person.name).where(
            Person.best_friend == context("user")
        ),
        "where-with-context-path": lambda: friends_named_as("user"),
        "count-equals": lambda: Person.select().where(Person.friends.size() == 2),
        "outer-where-limit": lambda: (
            Person.select(Person.name)
            .where((Person.name == "Semmy") | (Person.name == "Moa"))
            .limit(1)
        ),
        "outer-where-different-props-or": lambda: Person.select(Person.name, Person.hobby).where(
            (Person.name == "Jinx") | (Person.hobby == "Jogging")
        ),
        "where-root-is-iri": lambda: Person.select(Person.name).where(Person.id.is_iri()),
        # Nested selects
        "sub-select-single-prop": lambda: Person.select(
            Person.best_friend.select(name=Person.name)
        ),
        "sub-select-plural-custom": lambda: Person.select(
            Person.friends.select(name=Person.name, hobby=Person.hobby)
        ),
        "double-nested-sub-select": lambda: Person.select(
            Person.friends.select(Person.best_friend.select(name=Person.name))
        ),
        "sub-select-all-properties": lambda: Person.select(Person.friends.select_all()),
        "sub-select-all-properties-single": lambda: Person.select(Person.best_friend.select_all()),
        "sub-select-all-primitives": lambda: Person.select(
            Person.best_friend.select(Person.name, Person.birth_date, Person.is_real_person)
        ),
        "sub-select-array": lambda: Person.select(Person.friends.select(Person.name, Person.hobby)),
        "nested-queries2": lambda: Person.select(
            Person.friends.select(Person.first_pet, Person.best_friend.select(name=Person.name))
        ),
        "plural-filtered-nested-sub-select": lambda: Person.select(
            Person.plural_test_prop.where(Person.name == "Moa").select(
                Person.name, Person.friends.select(Person.name, Person.hobby)
            )
        ),
        "nested-filtered-sub-selects": lambda: Person.select(
            Person.plural_test_prop.where(Person.name == "Moa").select(
                Person.name,
                Person.friends.where(Person.name == "Jinx").select(Person.name, Person.hobby),
            )
        ),
        "triple-nested-sub-select": lambda: Person.select(
            Person.friends.select(
                Person.best_friend.select(
                    Person.friends.select(name=Person.name, hobby=Person.hobby)
                )
            )
        ),
        "double-nested-singular-plural": lambda: Person.select(
            Person.best_friend.select(Person.friends.select(name=Person.name, hobby=Person.hobby))
        ),
        "double-nested-plural-singular": lambda: Person.select(
            Person.friends.select(
                Person.best_friend.select(name=Person.name, isReal=Person.is_real_person)
            )
        ),
        "sub-select-array-of-paths": lambda: Person.select(
            Person.friends.select(Person.name, Person.hobby, Person.birth_date)
        ),
        "sub-select-singular-array-paths": lambda: Person.select(
            Person.best_friend.select(Person.name, Person.hobby, Person.is_real_person)
        ),
        "sub-select-with-count": lambda: Person.select(
            Person.friends.select(name=Person.name, numFriends=Person.friends.size())
        ),
        "mixed-path-and-sub-select": lambda: Person.select(
            Person.name, Person.friends.select(name=Person.name, hobby=Person.hobby)
        ),
        "multiple-sub-selects-in-array": lambda: Person.select(
            Person.friends.select(name=Person.name), Person.best_friend.select(hobby=Person.hobby)
        ),
        "sub-select-with-one": lambda: (
            Person.select(Person.friends.select(name=Person.name, hobby=Person.hobby))
            .where(Person.id == entity.p1)
            .one()
        ),
        "sub-select-all-plural": lambda: Person.select(Person.friends.select_all()),
        "sub-select-all-singular": lambda: Person.select(Person.best_friend.select_all()),
        "employee-sub-select": lambda: Employee.select(
            Employee.best_friend.select(name=Employee.name, dept=Employee.department)
        ),
        "preload-best-friend": lambda: Person.select(Person.best_friend.preload(NameCard)),
        "preload-best-friend-with-field-set": lambda: Person.select(
            Person.best_friend.preload(NameFieldSetCard)
        ),
        "query-builder-preload": lambda: Person.select(Person.name).preload(
            Person.best_friend, NameCard
        ),
        # Sorting
        "sort-by-asc": lambda: Person.select(Person.name).order_by(Person.name),
        "sort-by-desc": lambda: Person.select(Person.name).order_by(Person.name, descending=True),
        # Leaving out
        "minus-shape": lambda: Person.select(Person.name).exclude(Employee),
        "minus-root-is-blank": lambda: Person.select(Person.name).exclude(Person.id.is_blank()),
        "minus-condition": lambda: Person.select(Person.name).exclude(Person.hobby == "Chess"),
        "minus-chained": lambda: (
            Person.select(Person.name).exclude(Employee).exclude(Person.hobby == "Chess")
        ),
        "minus-multi-property": lambda: Person.select(Person.name).exclude(
            Person.hobby, Person.nick_names
        ),
        "minus-nested-path": lambda: Person.select(Person.name).exclude(Person.best_friend.name),
        "minus-mixed": lambda: Person.select(Person.name).exclude(
            Person.hobby, Person.best_friend.name
        ),
        "minus-single-property": lambda: Person.select(Person.name).exclude(Person.hobby),
        # Computed values
        "expr-strlen": lambda: Person.select(Person.name.length()),
        "expr-custom-key": lambda: Person.select(nameLen=Person.name.length()),
        "expr-nested-path": lambda: Person.select(Person.best_friend.name.upper()),
        "expr-multiple": lambda: Person.select(Person.name, Person.name.length()),
        "where-expr-strlen": lambda: Person.select(name=Person.name).where(
            Person.name.length() > 5
        ),
        "where-expr-arithmetic": lambda: Person.select(name=Person.name).where(
            Person.name.length() + 10 < 100
        ),
        "where-expr-and-chain": lambda: Person.select(name=Person.name).where(
            (Person.name.length() > 5) & (Person.name.length() < 20)
        ),
        "where-expr-mixed": lambda: Person.select(name=Person.name).where(
            (Person.name == "Bob") & (Person.name.length() > 3)
        ),
        "where-expr-nested-path": lambda: Person.select(name=Person.name).where(
            Person.best_friend.name.length() > 3
        ),
        "where-expr-with-projection": lambda: Person.select(
            name=Person.name, nameLen=Person.name.length()
        ).where(Person.name.length() > 2),
        # Mutations
        "update-simple": lambda: Person.update(hobby="Chess").for_id(entity.p1),
        "create-simple": lambda: Person.create(name="Test Create", hobby="Chess"),
        "create-with-friends": lambda: Person.create(
            name="Test Create", friends=[entity.p2, Person(name="New Friend")]
        ),
        "create-with-fixed-id": lambda: Person.create(
            id=entity["fixed-id"], name="Fixed", best_friend=entity["fixed-id-2"]
        ),
        "delete-single": lambda: Person.delete(entity["to-delete"]),
        "delete-single-ref": lambda: Person.delete(entity["to-delete"]),
        "delete-multiple": lambda: Person.delete(entity["to-delete-1"], entity["to-delete-2"]),
        "delete-multiple-full": lambda: Person.delete(entity["to-delete-1"], entity["to-delete-2"]),
        "delete-all": lambda: Person.delete_all(),
        "delete-where": lambda: Person.delete_where(Person.hobby == "Chess"),
        "delete-all-builder": lambda: Person.delete_all(),
        "delete-where-builder": lambda: Person.delete_where(Person.hobby == "Chess"),
        "where-expr-delete-builder": lambda: Person.delete_where(Person.name.length() > 3),
        "update-overwrite-set": lambda: Person.update(friends=[entity.p2]).for_id(entity.p1),
        "update-unset-single-undefined": lambda: Person.update(hobby=UNSET).for_id(entity.p1),
        "update-unset-single-null": lambda: Person.update(hobby=None).for_id(entity.p1),
        "update-unset-multi-undefined": lambda: Person.update(friends=UNSET).for_id(entity.p1),
        "update-overwrite-nested": lambda: Person.update(best_friend=Person(name="Bestie")).for_id(
            entity.p1
        ),
        "update-pass-id-references": lambda: Person.update(best_friend=entity.p2).for_id(entity.p1),
        "update-add-remove-multi": lambda: Person.update(
            friends=change(add=[entity.p2], remove=[entity.p3])
        ).for_id(entity.p1),
        "update-remove-multi": lambda: Person.update(friends=change(remove=[entity.p2])).for_id(
            entity.p1
        ),
        "update-add-remove-same": lambda: Person.update(
            friends=change(add=[entity.p2], remove=[entity.p3])
        ).for_id(entity.p1),
        "update-nested-with-predefined-id": lambda: Person.update(
            best_friend=Person(id=entity["p3-best-friend"], name="Bestie")
        ).for_id(entity.p1),
        "update-birth-date": lambda: Person.update(
            birth_date=datetime(2020, 1, 1, tzinfo=UTC)
        ).for_id(entity.p1),
        "update-for-all": lambda: Person.update(hobby="Chess").for_all(),
        "update-where": lambda: Person.update(hobby="Archived").where(Person.hobby == "Chess"),
        "update-expr-callback": lambda: Dog.update(guard_dog_level=Dog.guard_dog_level + 1).for_id(
            entity.d1
        ),
        "update-expr-now": lambda: Person.update(birth_date=fn.now()).for_id(entity.p1),
        "update-expr-traversal": lambda: Person.update(
            hobby=Person.best_friend.name.upper()
        ).for_id(entity.p1),
        "update-expr-shared-traversal": lambda: Person.update(
            name=Person.best_friend.name.upper(), hobby=Person.best_friend.hobby.lower()
        ).for_id(entity.p1),
        "where-expr-update-builder": lambda: Person.update(hobby="Archived").where(
            Person.name.length() > 3
        ),
    },
)
