"""Selecting, sorting and paging."""

from fixtures import entity
from fixtures.field_notes import Article, Notice, PressReleaseShape, Route, Section, Topic, field
from fixtures.inventory import Part
from fixtures.path_node import PathNode
from fixtures.people import Dog, Employee, Metric, Person
from linked import FieldSet, Node, Shape, graphs, shape_by_iri

from . import cases, refused

cases(
    "select.fields",
    {
        "none": lambda: Person.select(),
        "literal": lambda: Person.select(Person.name),
        "literal-array": lambda: Person.select([Person.name]),
        "literals": lambda: Person.select(
            Person.hobby, Person.name, Person.birth_date, Person.is_real_person
        ),
        "literal-set": lambda: Person.select(Person.nick_names),
        "relation": lambda: Person.select(Person.best_friend),
        "relation-set": lambda: Person.select(Person.friends),
        "nested": lambda: Person.select(Person.best_friend.name),
        "nested-set": lambda: Person.select(Person.friends.name),
        "deep": lambda: Person.select(Person.friends.best_friend.best_friend.name),
        "mixed": lambda: Person.select(
            Person.name, Person.friends, Person.best_friend.name, Person.friends.friends.name
        ),
        "same-relation": lambda: Person.select(Person.best_friend.name, Person.best_friend.hobby),
        "duplicate": lambda: Person.select(Person.name, Person.name),
        "subject": lambda: Person.select(Person.id, Person.name),
        "every-datatype": lambda: Metric.select(
            Metric.score,
            Metric.rating,
            Metric.views,
            Metric.count,
            Metric.joined_on,
            Metric.scores,
        ),
        "complex-paths": lambda: PathNode.select(
            PathNode.friend_name,
            PathNode.contact,
            PathNode.known_by_name,
            PathNode.report_names,
            PathNode.knows_chain_names,
            PathNode.maybe_known_names,
        ),
        "path-forms": lambda: Route.select(
            Route.iri,
            Route.prefixed,
            Route.sequence,
            Route.alternative,
            Route.previous.iri,
            Route.zero_or_more,
            Route.negated.previous,
            Route.grouped,
            Route.bracketed,
        ),
        "list": lambda: Article.select(Article.keywords, Article.contributors, Article.references),
        "list-nested": lambda: Article.select(Article.related.keywords),
        "inherited": lambda: PressReleaseShape.select(
            PressReleaseShape.title,
            PressReleaseShape.code,
            PressReleaseShape.contacts,
            PressReleaseShape.author.name,
        ),
        "root-shape-properties": lambda: Person.select(Person.label, Person.type),
        "empty-list": lambda: Person.select([]),
    },
)

cases(
    "select.object",
    {
        "names": lambda: Person.select(title=Person.name, pastime=Person.hobby),
        "same-name": lambda: Person.select(name=Person.name),
        "nested": lambda: Person.select(
            friendName=Person.best_friend.name, names=Person.friends.name
        ),
        "relation": lambda: Person.select(friend=Person.best_friend, all=Person.friends),
        "subject": lambda: Person.select(person=Person.id, name=Person.name),
        "key-order": lambda: Person.select(z=Person.name, a=Person.hobby, m=Person.birth_date),
        "unusual-keys": lambda: Person.select(
            **{
                "first name": Person.name,
                "größe": Person.hobby,
                "a.b": Person.birth_date,
                '"q"': Person.is_real_person,
            }
        ),
    },
)

cases(
    "select.size",
    {
        "relation": lambda: Person.select(Person.friends.size()),
        "literal": lambda: Person.select(Person.nick_names.size()),
        "nested": lambda: Person.select(Person.friends.friends.size()),
        "named": lambda: Person.select(numFriends=Person.friends.size()),
        "subselect": lambda: Person.select(
            Person.friends.select(name=Person.name, numFriends=Person.friends.size())
        ),
        "two": lambda: Person.select(friends=Person.friends.size(), nicks=Person.nick_names.size()),
        "label": lambda: Person.select(Person.friends.size()),
    },
)

cases(
    "select.sort",
    {
        "ascending": lambda: Person.select(Person.name).order_by(Person.name),
        "descending": lambda: Person.select(Person.name).order_by(Person.name, descending=True),
        "several": lambda: Person.select(Person.name).order_by(
            Person.hobby, Person.name, descending=True
        ),
        "nested": lambda: Person.select(Person.name).order_by(Person.best_friend.name),
        "relation": lambda: Person.select(Person.name).order_by(Person.best_friend),
        "subject": lambda: Person.select(Person.name).order_by(Person.id),
        "subject-last": lambda: Person.select(Person.name).order_by(Person.name, Person.id),
        "filtered-class-relation": lambda: Article.select(Article.title).order_by(
            Article.topics.as_(Topic).where(Topic.name == "Birds").name
        ),
        "old-name": lambda: Person.select(Person.name).order_by(Person.name, descending=True),
        "expression": lambda: Person.select(Person.name).order_by(
            Person.hobby.length(), descending=True
        ),
        "expression-and-path": lambda: Person.select(Person.name).order_by(
            Person.hobby.lower(), Person.name
        ),
        "filtered": lambda: Person.select(Person.name).order_by(
            Person.friends.where(Person.name == "Anna").hobby
        ),
        "filtered-second": lambda: Person.select(Person.name).order_by(
            Person.best_friend.friends.where(Person.name == "Anna").hobby, descending=True
        ),
        "filtered-and": lambda: Person.select(Person.name).order_by(
            Person.friends.where((Person.name == "Anna") & (Person.hobby == "Chess")).birth_date
        ),
        "filtered-cast": lambda: Person.select(Person.name).order_by(
            Person.pets.as_(Dog).where(Dog.guard_dog_level > 1).guard_dog_level
        ),
        "cast": lambda: Person.select(Person.name).order_by(
            Person.first_pet.as_(Dog).guard_dog_level
        ),
        "replaced": lambda: Person.select(Person.name).order_by(Person.hobby).order_by(Person.name),
    },
)
refused(
    "select.sort",
    {
        "aggregate": lambda: Person.select(Person.name).order_by(Person.friends.size()),
        "string": lambda: Person.select(Person.name).order_by("name"),
        "nothing": lambda: Person.select(Person.name).order_by(),
    },
)

cases(
    "select.paging",
    {
        "limit": lambda: Person.select(Person.name).limit(10),
        "offset": lambda: Person.select(Person.name).offset(20),
        "both": lambda: Person.select(Person.name).offset(20).limit(10),
        "zero": lambda: Person.select(Person.name).limit(0).offset(0),
        "last-wins": lambda: Person.select(Person.name).limit(10).limit(3),
    },
)

cases(
    "select.nested-paging",
    {
        "limit": lambda: Person.select(Person.friends.select(Person.name).limit(3)),
        "limit-offset": lambda: Person.select(
            Person.friends.select(Person.name).limit(3).offset(6)
        ),
        "order-label": lambda: Person.select(
            Person.friends.select(Person.name).order_by(Person.name)
        ),
        "order-direction": lambda: Person.select(
            Person.friends.select(Person.name).order_by(Person.hobby, descending=True)
        ),
        "order-list": lambda: Person.select(
            Person.friends.select(Person.name).order_by(Person.hobby, Person.name, descending=True)
        ),
        "order-callback": lambda: Person.select(
            Person.friends.select(Person.name).order_by(Person.birth_date, descending=True)
        ),
        "order-callback-list": lambda: Person.select(
            Person.friends.select(Person.name).order_by(Person.hobby, Person.name)
        ),
        "everything": lambda: Person.select(
            top=Person.friends.where(Person.hobby == "Chess")
            .select(name=Person.name, friends=Person.friends.size())
            .order_by(Person.name, descending=True)
            .limit(5)
            .offset(10)
        ),
        "two-levels": lambda: Person.select(
            Person.friends.select(
                Person.name, Person.friends.select(Person.name).order_by(Person.name).limit(2)
            ).limit(4)
        ),
        "zero": lambda: Person.select(Person.friends.select(Person.name).limit(0)),
    },
)

cases(
    "select.subselect",
    {
        "one": lambda: Person.select(Person.friends.select(Person.name)),
        "list": lambda: Person.select(Person.friends.select(Person.name, Person.hobby)),
        "single-valued": lambda: Person.select(
            Person.best_friend.select(Person.name, Person.hobby)
        ),
        "object": lambda: Person.select(
            Person.friends.select(name=Person.name, pastime=Person.hobby)
        ),
        "named": lambda: Person.select(circle=Person.friends.select(name=Person.name)),
        "nested": lambda: Person.select(
            Person.friends.select(
                Person.best_friend.select(
                    Person.friends.select(name=Person.name, hobby=Person.hobby)
                )
            )
        ),
        "siblings": lambda: Person.select(
            Person.name,
            Person.friends.select(name=Person.name),
            Person.best_friend.select(Person.hobby),
        ),
        "nested-path-inside": lambda: Person.select(
            Person.friends.select(Person.best_friend.name, Person.pets)
        ),
        "after-path": lambda: Person.select(Person.best_friend.friends.select(Person.name)),
        "empty": lambda: Person.select(Person.friends.select()),
        "absent-items": lambda: Person.select(
            Person.friends.select(Person.name, None, None, Person.hobby)
        ),
        "member-itself": lambda: Person.select(
            Person.friends.select(friend=Person.id, name=Person.name)
        ),
        "across-packages": lambda: Article.select(
            Article.author.select(Person.name, Person.best_friend.name)
        ),
        "subclass": lambda: Employee.select(
            Employee.best_friend.select(name=Employee.name, dept=Employee.department)
        ),
    },
)

cases(
    "select.all",
    {
        "shape": lambda: Person.select_all(),
        "subclass": lambda: Employee.select_all(),
        "three-levels": lambda: PressReleaseShape.select_all(),
        "builder": lambda: Metric.select(Metric.score).select_all(),
        "relation": lambda: Person.select(Person.best_friend.select_all()),
        "relation-set": lambda: Person.select(Person.friends.select_all()),
        "cast": lambda: Person.select(Person.pets.as_(Dog).select_all()),
        "filtered": lambda: Person.select(Person.friends.where(Person.name == "Moa").select_all()),
        "no-properties": lambda: Part.select_all(),
    },
)


class PersonCard:
    """A component: something that says what it needs of a person."""

    query = Person.select(name=Person.name, hobby=Person.hobby)


class FieldSetCard:
    query = FieldSet(Person, Person.name, Person.hobby)


cases(
    "select.preload",
    {
        "field": lambda: Person.select(Person.hobby, Person.best_friend.preload(PersonCard)),
        "field-set": lambda: Person.select(Person.friends.preload(PersonCard)),
        "field-min": lambda: Person.select(
            Person.best_friend.preload(Person.select(first=Person.nick_names.min()))
        ),
        "fieldset-component": lambda: Person.select(Person.best_friend.preload(FieldSetCard)),
        "builder": lambda: Person.select(Person.name).preload(Person.best_friend, PersonCard),
        "builder-two": lambda: (
            Person.select()
            .preload(Person.friends, PersonCard)
            .preload(Person.best_friend, PersonCard)
            .select(Person.name)
        ),
        "builder-alone": lambda: Person.select().preload(Person.best_friend, PersonCard),
    },
)

cases(
    "select.type",
    {
        "subject": lambda: Person.select(Person.name, Person.types()),
        "named": lambda: Person.select(kind=Person.types()),
        "nested": lambda: Person.select(Person.best_friend.types(), Person.friends.types()),
        "subselect": lambda: Person.select(Person.friends.select(Person.name, Person.types())),
        "label": lambda: Person.select("name", "$type"),
        "where": lambda: Person.select(Person.name).where(Person.types() == field.Topic),
        "where-both": lambda: Person.select(Person.name).where(
            (Person.types() == field.A) & (Person.types() == field.B)
        ),
        "where-not": lambda: Person.select(Person.name).where(~(Person.types() == field.Topic)),
        "where-some": lambda: Person.select(Person.name).where(
            Person.types().any(lambda type_: type_.id.in_([field.A, field.B]))
        ),
        "where-none": lambda: Person.select(Person.name).where(
            Person.types().none(lambda type_: type_ == field.Topic)
        ),
        "where-nested": lambda: Person.select(Person.name).where(
            Person.friends.types() == field.Topic
        ),
        "where-in-quantifier": lambda: Person.select(Person.name).where(
            Person.friends.any((Person.types() == field.Topic) & (Person.name == "Moa"))
        ),
        "sort": lambda: Person.select(Person.name).order_by(Person.best_friend.types()),
    },
)

cases(
    "select.inline-filter",
    {
        "relation": lambda: Person.select(Person.friends.where(Person.name == "Moa")),
        "then-path": lambda: Person.select(Person.friends.where(Person.name == "Moa").name),
        "second-segment": lambda: Person.select(
            Person.best_friend.friends.where(Person.name == "Moa").hobby
        ),
        "first-of-three": lambda: Person.select(
            Person.friends.where(Person.name == "Moa").best_friend.hobby
        ),
        "subselect": lambda: Person.select(
            Person.friends.where(Person.hobby == "Chess").select(Person.name, Person.hobby)
        ),
        "nested-subselects": lambda: Person.select(
            Person.friends.where(Person.name == "Moa").select(
                Person.name,
                Person.friends.where(Person.name == "Jinx").select(hobby=Person.hobby),
            )
        ),
        "named": lambda: Person.select(moas=Person.friends.where(Person.name == "Moa")),
        "and": lambda: Person.select(
            Person.friends.where((Person.name == "Moa") & (Person.hobby == "Jogging"))
        ),
        "expression": lambda: Person.select(Person.friends.where(Person.name.length() > 3).name),
        "quantifier": lambda: Person.select(
            Person.friends.where(Person.friends.any(Person.name == "Moa")).name
        ),
        "literal": lambda: Person.select(Person.hobby.where(lambda hobby: hobby == "Jogging")),
        "literal-nested": lambda: Person.select(
            Person.best_friend.hobby.where(lambda hobby: hobby == "Jogging")
        ),
        "member-itself": lambda: Person.select(Person.friends.where(Person.id == entity.p2).name),
        "member-one-of": lambda: Person.select(
            Person.friends.where(Person.id.in_([entity.p2, entity.p3])).name
        ),
        "count": lambda: Person.select(Person.friends.where(Person.hobby == "Chess").size()),
    },
)
refused(
    "select.inline-filter",
    {
        "twice": lambda: Person.select(
            Person.friends.where(Person.name == "Moa").friends.where(Person.name == "Jinx")
        ),
        "not-a-condition": lambda: Person.select(
            Person.friends.where(Person.name)  # type: ignore[arg-type]
        ),
    },
)

refused(
    "select.list-refusals",
    {
        "equals": lambda: Article.select(Article.title).where(
            Article.keywords == "x"  # type: ignore[arg-type, comparison-overlap]
        ),
        "one-of": lambda: Article.select(Article.title).where(
            Article.keywords.in_(["x"])  # type: ignore[attr-defined]
        ),
        "count-distinct": lambda: Article.select(
            Article.contributors.count_distinct()  # type: ignore[attr-defined]
        ),
        "select": lambda: Article.select(
            Article.contributors.select()  # type: ignore[attr-defined]
        ),
        "where": lambda: Article.select(
            Article.contributors.where(lambda c: c.is_iri())  # type: ignore[attr-defined]
        ),
        "as": lambda: Article.select(Article.contributors.as_(Person)),  # type: ignore[attr-defined]
    },
)

cases(
    "select.minus",
    {
        "shape": lambda: Person.select(Person.name).exclude(Employee),
        "condition": lambda: Person.select(Person.name).exclude(Person.hobby == "Chess"),
        "condition-and": lambda: Person.select(Person.name).exclude(
            (Person.hobby == "Chess") & (Person.name == "Moa")
        ),
        "condition-quantifier": lambda: Person.select(Person.name).exclude(
            Person.friends.any(Person.name == "Moa")
        ),
        "condition-term": lambda: Person.select(Person.name).exclude(Person.id.is_blank()),
        "property": lambda: Person.select(Person.name).exclude(Person.hobby),
        "properties": lambda: Person.select(Person.name).exclude(Person.hobby, Person.nick_names),
        "nested": lambda: Person.select(Person.name).exclude(Person.best_friend.name),
        "nested-mixed": lambda: Person.select(Person.name).exclude(
            Person.hobby, Person.best_friend.friends.name
        ),
        "relation": lambda: Person.select(Person.name).exclude(Person.friends),
        "inherited": lambda: Employee.select(Employee.name).exclude(Employee.name, Employee.hobby),
        "several": lambda: (
            Person.select(Person.name)
            .exclude(Employee)
            .exclude(Person.hobby == "Chess")
            .exclude(Person.friends)
        ),
    },
)

cases(
    "select.target",
    {
        "reference": lambda: Person.select(Person.name).for_id(entity.p1),
        "string": lambda: Person.select(Person.name).for_id("https://data.example.org/p1"),
        "prefixed": lambda: Person.select(Person.name).for_id("ex:p1"),
        "scheme": lambda: Person.select(Person.name).for_id("urn:person:p1"),
        "reference-not-expanded": lambda: Person.select(Person.name).for_id(Node("ex:p1")),
        "null": lambda: Person.select(Person.name).for_id(None),
        "several": lambda: Person.select(Person.name).for_ids([entity.p1, entity.p2]),
        "several-strings": lambda: Person.select(Person.name).for_ids(["ex:p1", entity.p2]),
        "several-none": lambda: Person.select(Person.name).for_ids([]),
        "all-after-one": lambda: Person.select(Person.name).for_id(entity.p1).for_all(),
        "one-after-several": lambda: (
            Person.select(Person.name).for_ids([entity.p1]).for_id(entity.p2)
        ),
        "after-null": lambda: Person.select(Person.name).for_id(None).for_id(entity.p1),
        "one": lambda: Person.select(Person.name).one(),
        "one-filtered": lambda: Person.select(Person.name).where(Person.id == entity.p1).one(),
        "one-after-limit": lambda: Person.select(Person.name).limit(5).one(),
        "null-after-one": lambda: Person.select(Person.name).for_id(entity.p1).for_id(None),
        "null-after-several": lambda: Person.select(Person.name).for_ids([entity.p1]).for_id(None),
        "several-after-null": lambda: Person.select(Person.name).for_id(None).for_ids([entity.p1]),
        "all-after-null": lambda: Person.select(Person.name).for_id(None).for_all(),
        "one-after-one": lambda: Person.select(Person.name).for_id(entity.p1).for_id(entity.p2),
        "several-after-one": lambda: (
            Person.select(Person.name).for_id(entity.p1).for_ids([entity.p2])
        ),
        "several-after-several": lambda: (
            Person.select(Person.name).for_ids([entity.p1]).for_ids([entity.p2])
        ),
        "all-after-several": lambda: Person.select(Person.name).for_ids([entity.p1]).for_all(),
        "none-after-one": lambda: Person.select(Person.name).for_id(entity.p1).for_ids([]),
        "several-repeated": lambda: Person.select(Person.name).for_ids([entity.p1, entity.p1]),
        "several-after-first": lambda: (
            Person.select(Person.name).one().for_ids([entity.p1, entity.p2])
        ),
        "several-first": lambda: Person.select(Person.name).for_ids([entity.p1, entity.p2]).one(),
        "limit-after-one": lambda: Person.select(Person.name).one().limit(5),
        "all-after-first": lambda: Person.select(Person.name).limit(5).one().for_all(),
        "for-after-limit": lambda: Person.select(Person.name).limit(5).for_id(entity.p1),
    },
)
refused(
    "select.target",
    {
        "unknown-prefix": lambda: Person.select(Person.name).for_id("nope:p1"),
        "no-iri": lambda: Person.select(Person.name).for_id("p1"),
    },
)

GRAPH = "https://data.example.org/graph"
cases(
    "select.graphs",
    {
        "one": lambda: Person.select(Person.name).from_graphs(f"{GRAPH}/a"),
        "several": lambda: Person.select(Person.name).from_graphs(
            f"{GRAPH}/b", f"{GRAPH}/a", f"{GRAPH}/b"
        ),
        "portable": lambda: Person.select(Person.name).from_graphs(
            graphs.default, graphs.union, graphs.all_ontologies, graphs.all_shapes, graphs.registry
        ),
        "urn": lambda: Person.select(Person.name).from_graphs("urn:graph:a"),
        "last": lambda: (
            Person.select(Person.name)
            .from_graphs("urn:graph:a")
            .where(Person.name == "Moa")
            .order_by(Person.name)
            .limit(1)
        ),
        "replaced": lambda: (
            Person.select(Person.name).from_graphs("urn:graph:a").from_graphs("urn:graph:b")
        ),
    },
)
refused(
    "select.graphs",
    {
        "empty": lambda: Person.select(Person.name).from_graphs(),
        "relative": lambda: Person.select(Person.name).from_graphs("graph/a"),
        "spaces": lambda: Person.select(Person.name).from_graphs(f"{GRAPH} a"),
    },
)

cases(
    "select.cast",
    {
        "set": lambda: Person.select(Person.pets.as_(Dog).guard_dog_level),
        "single": lambda: Person.select(Person.first_pet.as_(Dog).guard_dog_level),
        "inherited-property": lambda: Person.select(Person.pets.as_(Dog).best_friend),
        "alone": lambda: Person.select(Person.pets.as_(Dog)),
        "nested": lambda: Person.select(Person.best_friend.first_pet.as_(Dog).guard_dog_level),
        "to-employee": lambda: Person.select(Person.friends.as_(Employee).department),
        "deeper-shape": lambda: Article.select(Article.related.as_(PressReleaseShape).contacts),
        "unrelated-base": lambda: Article.select(Article.license.as_(Topic).name),
        "subselect": lambda: Person.select(
            Person.pets.as_(Dog).select(Dog.guard_dog_level, Dog.best_friend)
        ),
        "subselect-named": lambda: Person.select(
            dogs=Person.pets.as_(Dog).select(level=Dog.guard_dog_level)
        ),
        "filter": lambda: Person.select(
            Person.pets.as_(Dog).where(Dog.guard_dog_level > 2).guard_dog_level
        ),
        "filter-then-subselect": lambda: Person.select(
            Person.pets.as_(Dog).where(Dog.guard_dog_level > 2).select(Dog.guard_dog_level)
        ),
        "two-casts": lambda: Person.select(
            Person.best_friend.as_(Employee).first_pet.as_(Dog).guard_dog_level
        ),
        "declaring-shape": lambda: Notice.select(Notice.entries.as_(PressReleaseShape).status),
        "subselect-empty": lambda: Person.select(Person.pets.as_(Dog).select()),
        "subselect-empty-limit": lambda: Person.select(Person.pets.as_(Dog).select().limit(2)),
    },
)

cases(
    "select.class-relation",
    {
        "relation": lambda: Article.select(Article.topics, Article.main_topic),
        "root-properties": lambda: Article.select(Article.topics.label, Article.main_topic.label),
        "path": lambda: Article.select(Article.topics.as_(Topic).name),
        "path-single": lambda: Article.select(Article.main_topic.as_(Topic).name),
        "subselect": lambda: Article.select(Article.topics.as_(Topic).select(Topic.name)),
        "subselect-root": lambda: Article.select(Article.topics.select(Shape.label)),
        "filter": lambda: Article.select(
            Article.topics.as_(Topic).where(Topic.name == "Birds").name
        ),
        "quantifier": lambda: Article.select(Article.title).where(
            Article.topics.as_(Topic).any(Topic.name == "Birds")
        ),
        "nested-quantifier": lambda: Article.select(Article.title).where(
            Article.topics.as_(Topic).any(Topic.broader.all(Topic.name == "Nature"))
        ),
        "equals": lambda: Article.select(Article.title).where(Article.topics == field.Topic1),
        "sort": lambda: Article.select(Article.title).order_by(Article.topics.as_(Topic).name),
    },
)
refused(
    "select.class-relation",
    {"own-property": lambda: Article.select(Article.topics.name)},  # type: ignore[attr-defined]
)

cases(
    "select.combinations",
    {
        "subselect-three": lambda: Person.select(
            Person.friends.select(Person.name, Person.hobby, Person.birth_date)
        ),
        "subselect-single-three": lambda: Person.select(
            Person.best_friend.select(Person.name, Person.hobby, Person.is_real_person)
        ),
        "path-and-subselect": lambda: Person.select(
            Person.name, Person.friends.select(name=Person.name, hobby=Person.hobby)
        ),
        "two-subselects": lambda: Person.select(
            Person.friends.select(name=Person.name), Person.best_friend.select(hobby=Person.hobby)
        ),
        "subselect-one": lambda: (
            Person.select(Person.friends.select(name=Person.name, hobby=Person.hobby))
            .where(Person.id == entity.p1)
            .one()
        ),
        "minus-chain": lambda: (
            Person.select(Person.name).exclude(Employee).exclude(Person.hobby == "Chess")
        ),
        "minus-mixed": lambda: Person.select(Person.name).exclude(
            Person.hobby, Person.best_friend.name
        ),
        "computed-named": lambda: Person.select(nameLen=Person.name.length()),
        "computed-nested": lambda: Person.select(Person.best_friend.name.upper()),
        "computed-in-list": lambda: Person.select(Person.name, Person.name.length()),
        "named-where-computed": lambda: Person.select(name=Person.name).where(
            Person.name.length() > 5
        ),
        "named-where-arithmetic": lambda: Person.select(name=Person.name).where(
            Person.name.length() + 10 < 100
        ),
        "named-where-range": lambda: Person.select(name=Person.name).where(
            (Person.name.length() > 5) & (Person.name.length() < 20)
        ),
        "named-where-mixed": lambda: Person.select(name=Person.name).where(
            (Person.name == "Bob") & (Person.name.length() > 3)
        ),
        "named-where-nested": lambda: Person.select(name=Person.name).where(
            Person.best_friend.name.length() > 3
        ),
        "computed-field-and-where": lambda: Person.select(
            name=Person.name, nameLen=Person.name.length()
        ).where(Person.name.length() > 2),
        "report": lambda: (
            Article.select(
                title=Article.title,
                words=Article.word_count,
                long=Article.word_count > 1000,
                author=Article.author.select(name=Person.name, friends=Person.friends.size()),
                sections=Article.sections.where(Section.position > 0)
                .select(Section.heading, Section.subsections.select(Section.heading))
                .order_by(Section.position)
                .limit(20),
                topics=Article.topics.as_(Topic).select(Topic.name),
                keywords=Article.keywords,
                best=Article.rating.max(),
            )
            .where(
                Article.status.in_(["draft", "published"])
                & (Article.author.name == "Moa")
                & Article.title.contains("delta")
            )
            .exclude(Article.published == False)  # noqa: E712
            .order_by(Article.published_on, Article.title.lower(), descending=True)
            .limit(10)
            .offset(20)
            .from_graphs("urn:graph:a", "urn:graph:b")
        ),
    },
)

PERSON = "https://linked.cm/shape/core/Person"
cases(
    "select.builder",
    {
        "labels": lambda: Person.select("name", "friends"),
        "shape-iri": lambda: shape_by_iri(PERSON).select("name"),
        "iri-callback": lambda: (
            shape_by_iri(PERSON).select(Person.name).where(Person.name == "Moa")
        ),
        "fieldset": lambda: Person.select(FieldSet(Person, "name", "friends.name")),
        "replaced": lambda: Person.select(Person.name).select(Person.hobby),
        # Here a second `where` adds to the first, so this is the query that core ends up with.
        "where-replaced": lambda: Person.select(Person.name).where(Person.hobby == "Chess"),
        "everything": lambda: (
            Person.select(Person.name)
            .from_graphs("urn:graph:a")
            .exclude(Employee)
            .order_by(Person.name)
            .where(Person.hobby == "Chess")
            .for_ids([entity.p1, entity.p2])
            .offset(5)
            .limit(10)
        ),
    },
)
refused(
    "select.builder",
    {
        "unknown-shape": lambda: shape_by_iri("https://example.org/shape/Unknown").select("name"),
        "unknown-label": lambda: Person.select("nope"),
        "unknown-property": lambda: Person.select(Person.nope),  # type: ignore[attr-defined]
        "unknown-nested": lambda: Person.select(
            Person.best_friend.nope  # type: ignore[attr-defined]
        ),
    },
)
