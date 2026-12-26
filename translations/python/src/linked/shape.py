"""Shapes: classes that say what nodes look like, and are what queries are written in."""

from __future__ import annotations

import builtins
import sys
from collections.abc import Callable, Iterable, Iterator, Mapping
from dataclasses import dataclass, replace
from typing import (
    TYPE_CHECKING,
    Any,
    ForwardRef,
    NoReturn,
    ParamSpec,
    TypeVar,
    dataclass_transform,
    get_args,
    get_origin,
    overload,
)

from . import _model as m
from . import registry
from ._values import brief, listed
from .errors import QueryError, ShapeError, UnknownPropertyError
from .expressions import ExpressionNode, NodeExpr, node_here
from .metadata import ROOT_SHAPE, PropertyInfo, ShapeInfo, every_node_of
from .nodes import Node
from .ontologies import rdf, rdfs
from .properties import (
    Declared,
    Many,
    One,
    Property,
    check_new_label,
    literal_property,
    object_property,
    property_info,
)
from .query_context import Context
from .registry import CORE_PACKAGE, Package
from .relations import RESERVED, Relation, unknown_property

if TYPE_CHECKING:
    from .expressions import Condition, NodeLike, NumExpr, Predicate, Quantifier
    from .fieldset import FieldSet
    from .mutations import Create, Delete, Update, Upsert
    from .results import Row
    from .select import (
        AskQuery,
        Fields,
        Labels,
        NamedFields,
        Preloadable,
        Select,
        Target,
    )

    OtherT = TypeVar("OtherT", bound="Shape")
    Params = ParamSpec("Params")

ShapeT = TypeVar("ShapeT", bound="Shape")


@dataclass(frozen=True, slots=True)
class _Options:
    """The class keywords of a shape."""

    iri: str
    name: str
    #: `None` for a shape of a catalog.
    package: Package | None
    target_class: Node | None = None
    description: str | None = None
    closed: bool | None = None
    ignored_properties: tuple[Node, ...] = ()
    dependent: bool = False
    shared_target_class: bool = False


def _any(_: object) -> NoReturn:
    """Stands for no condition, on what only the members of a relation have."""
    raise NotImplementedError


@dataclass_transform(kw_only_default=True)
class ShapeMeta(type):
    """The class of shape classes: queries start here, as `Person.select(...)`.

    For type checkers the parameter of `lambda p: ...` and a relation (`p.friends`) are the class
    itself, `type[Person]`, so their methods are declared here too. On a shape class itself they
    explain what to write instead.
    """

    # --- the shape

    @property
    def __shape__(cls) -> ShapeInfo:
        """What the shape says, as data."""
        return _info(cls, anywhere=True)

    @property
    def __iri__(cls) -> str:
        """The IRI of the shape."""
        options = cls.__dict__["__shape_options__"]
        assert isinstance(options, _Options)
        return options.iri

    if not TYPE_CHECKING:

        def __getattr__(cls, name: str) -> NoReturn:
            if name.startswith("_"):
                raise AttributeError(name)
            shape = cls.__shape__
            if name != "id" and name not in shape.by_attribute:
                raise unknown_property(shape, name)
            raise UnknownPropertyError(
                f"{cls.__name__}.{name} is read in a function, from its parameter: "
                f"{cls.__name__}.select(lambda p: p.{name})"
            )

        def __setattr__(cls, name: str, value: object) -> None:
            if isinstance(value, Property):
                raise ShapeError(
                    f"{cls.__name__}.{name}: properties are declared inside the class; a later "
                    "one would not be part of the shape"
                )
            super().__setattr__(name, value)

    # --- queries

    @overload
    def select(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        fields: NamedFields[ShapeT],
        /,
    ) -> Select[ShapeT, Row]: ...
    @overload
    def select(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        fields: Fields[ShapeT] | FieldSet | Labels | None = None,
        /,
    ) -> Select[ShapeT, ShapeT]: ...
    def select(cls, fields: Any = None, /) -> Any:
        """Reads fields of every node of the shape: `Person.select(lambda p: [p.name, p.age])`.

        The function gives a property, an expression, a nested select, a list of these, or a dict
        that names them. A `FieldSet` or a list of labels works too. Without an argument the store
        reads what it reads by default, `lambda p: []` reads no fields.
        """
        from .select import Select

        return Select._of_shape(cls.__iri__, fields)

    def select_all(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
    ) -> Select[ShapeT, ShapeT]:
        """Reads every property."""
        return cls.select(cls.__shape__.labels)

    def match(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        condition: Callable[[type[ShapeT]], Predicate] = _any,
    ) -> type[ShapeT]:
        """Inside a function of another query: every node of the shape, or those that meet the
        condition, as if a relation led to them.

        `Person.select(lambda p: {"articles": Article.match(lambda a: a.author.equals(p))})`
        """
        node = node_here()
        if node is None:
            raise QueryError(
                f"{cls.__name__}.match() is for the functions of another query, as in .select("
                f"lambda p: {{'found': {cls.__name__}.match(...)}}); on its own it is "
                f"{cls.__name__}.select(...).where(...)"
            )
        found: Any = Relation(replace(node, cast=None).child(every_node_of(cls.__shape__)))
        return found if condition is _any else found.where(condition)  # type: ignore[no-any-return]

    def exists(cls, node: Target | None) -> AskQuery:
        """Asks whether a node exists and has this shape; on `Shape`, whether it exists. `None` is
        nobody, as in `for_(None)`."""
        from .select import AskQuery, Select, subject

        if cls.__iri__ == ROOT_SHAPE:
            who = (
                m.SelectQuery(None, no_subject=True)
                if node is None
                else m.SelectQuery(None, subject=subject(node))
            )
            return AskQuery(m.TallyQuery("ask", who))
        return Select._of_shape(cls.__iri__).for_(node).exists()

    def create(
        cls: Callable[Params, ShapeT],
        /,
        *args: Params.args,
        **values: Params.kwargs,
    ) -> Create[ShapeT]:
        """Creates a node with these values, by attribute name; `id` is its IRI."""
        from .mutations import Create

        return Create._of(cls(*args, **values))

    @overload
    def update(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        values: Callable[[type[ShapeT]], Mapping[str, Any]],
        /,
    ) -> Update[ShapeT]: ...
    @overload
    def update(
        cls: Callable[Params, ShapeT],
        /,
        *args: Params.args,
        **values: Params.kwargs,
    ) -> Update[ShapeT]: ...
    def update(cls: Any, /, *computed: Any, **values: Any) -> Any:
        """Changes these values. Say of which nodes: `Person.update(hobby="Go").for_(node)`.

        Values that are computed from the node are written as a function:
        `Person.update(lambda p: {"age": p.age.plus(1)})`.
        """
        from .mutations import Update

        return Update._with_values(cls, computed, values)

    @overload
    def upsert(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        values: Callable[[type[ShapeT]], Mapping[str, Any]],
        /,
    ) -> Upsert[ShapeT]: ...
    @overload
    def upsert(
        cls: Callable[Params, ShapeT],
        /,
        *args: Params.args,
        **values: Params.kwargs,
    ) -> Upsert[ShapeT]: ...
    def upsert(cls: Any, /, *computed: Any, **values: Any) -> Any:
        """Changes the node given with `.for_(...)`, or creates it. Takes what `update()` takes."""
        from .mutations import Upsert

        return Upsert._with_values(cls, computed, values)

    def delete(cls, nodes: Target | Iterable[Target]) -> Delete[Any]:
        """Deletes a node of this shape, or several; on `Shape`, nodes of any shape."""
        from .mutations import Delete

        iri = cls.__iri__
        return Delete._nodes(None if iri == ROOT_SHAPE else iri, nodes)

    def delete_where(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        condition: Callable[[type[ShapeT]], Predicate],
    ) -> Delete[ShapeT]:
        """Deletes the nodes that meet a condition. `.where()` adds one."""
        from .mutations import Delete

        return Delete._where(cls.__iri__, condition)

    def delete_all(cls) -> Delete[Any]:
        """Deletes every node of the shape."""
        from .mutations import Delete

        return Delete._all(cls.__iri__)

    # --- the node that is read, and relations

    @overload
    def __eq__(cls, other: NodeLike) -> Predicate: ...  # type: ignore[overload-overlap]
    @overload
    def __eq__(cls, other: object) -> bool: ...
    def __eq__(cls, other: object) -> Any:
        cls._refuse_comparison(other)
        return type.__eq__(cls, other)

    @overload
    def __ne__(cls, other: NodeLike) -> Predicate: ...  # type: ignore[overload-overlap]
    @overload
    def __ne__(cls, other: object) -> bool: ...
    def __ne__(cls, other: object) -> Any:
        cls._refuse_comparison(other)
        return type.__ne__(cls, other)

    def _refuse_comparison(cls, other: object) -> None:
        if isinstance(other, (Node, Context, ExpressionNode, Relation)):
            raise QueryError(
                f"{cls.__name__} is a class; compare the node that is read, in a function: "
                "lambda p: p.equals(...)"
            )

    __hash__ = type.__hash__

    def equals(cls, other: NodeLike) -> Predicate:
        """Whether it is this node; of several nodes, whether one of them is."""
        raise _for_nodes(cls, "equals")

    def not_equals(cls, other: NodeLike) -> Predicate:
        """Whether it is another node; of several nodes, whether none of them is this one."""
        raise _for_nodes(cls, "not_equals")

    def one_of(cls, nodes: Iterable[NodeLike]) -> Condition:
        """Whether the node is one of these."""
        raise _for_nodes(cls, "one_of")

    def not_one_of(cls, nodes: Iterable[NodeLike]) -> Condition:
        """Whether the node is none of these."""
        raise _for_nodes(cls, "not_one_of")

    def is_defined(cls) -> Condition:
        """Whether there is a node."""
        raise _for_nodes(cls, "is_defined")

    def is_not_defined(cls) -> Condition:
        """Whether there is no node."""
        raise _for_nodes(cls, "is_not_defined")

    def types(cls) -> type[Shape]:
        """The RDF types of the node."""
        raise _for_nodes(cls, "types")

    def where(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        condition: Callable[[type[ShapeT]], Predicate],
    ) -> type[ShapeT]:
        """Reads only the members that meet the condition. For selected and sorted fields."""
        raise _for_nodes(cls, "where", "to filter the nodes, .select(...).where(...)")

    def some(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        condition: Callable[[type[ShapeT]], Predicate] = _any,
    ) -> Quantifier:
        """Whether at least one member meets the condition; without one, whether there is any."""
        raise _for_nodes(cls, "some")

    def every(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        condition: Callable[[type[ShapeT]], Predicate],
    ) -> Quantifier:
        """Whether every member meets the condition. It holds when there are no members."""
        raise _for_nodes(cls, "every")

    def none(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        condition: Callable[[type[ShapeT]], Predicate] = _any,
    ) -> Quantifier:
        """Whether no member meets the condition; without one, whether there is none."""
        raise _for_nodes(cls, "none")

    def size(cls) -> NumExpr:
        """How many members there are, of those that a filter before it lets through."""
        raise _for_nodes(cls, "size", "to count the nodes, .select().count()")

    def as_(cls, shape: type[OtherT]) -> type[OtherT]:
        """Reads the nodes as another shape: `p.pets.as_(Dog).guard_dog_level`."""
        raise _for_nodes(cls, "as_")

    def shared_as(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        name: str,
    ) -> type[ShapeT]:
        """Names the end of the path, in a selected field: all paths of the query with one name end
        at a common node: `[p.friends.shared_as("mate"), p.colleagues.shared_as("mate")]`."""
        raise _for_nodes(cls, "shared_as")

    def shared_with(  # type: ignore[misc]
        cls: type[ShapeT],  # pyright: ignore[reportGeneralTypeIssues]
        path: object,
    ) -> type[ShapeT]:
        """The same name as another path has: `p.friends.shared_with(mate)`."""
        raise _for_nodes(cls, "shared_with")

    def preload_for(cls, component: Preloadable) -> Select[Any, Any]:
        """Reads what a component needs of the members."""
        raise _for_nodes(cls, "preload_for")


def _for_nodes(cls: type, method: str, instead: str = "") -> QueryError:
    hint = f"; {instead}" if instead else ""
    return QueryError(
        f"{cls.__name__} is a shape; .{method}() is for the parameter of a function and its "
        f"relations: lambda p: p.{method}(...){hint}"
    )


class _Id:
    """The `id` of a shape: the node itself in a query, the IRI on an instance."""

    if TYPE_CHECKING:

        @overload
        def __get__(self, instance: None, owner: type) -> NodeExpr: ...
        @overload
        def __get__(self, instance: object, owner: type) -> str | None: ...

    def __get__(self, instance: Any, owner: Any) -> Any:
        if instance is None:
            raise AttributeError("id")  # the class explains
        return instance._id

    def __set__(self, instance: Any, value: str | Node | None) -> None:
        if value is not None and not isinstance(value, (str, Node)):
            raise QueryError(f"an id is an IRI or a Node, got {brief(value)}")
        instance._id = None if value is None else str(value)


class _Description:
    """What an instance holds. Not on `Shape`, where it would count as properties."""

    _id: str | None
    _values: dict[str, Any]
    #: Of a node that was read, everything that was read; `None` for one that is described.
    _read: dict[str, Any] | None


class Shape(_Description, metaclass=ShapeMeta):
    """The base of every shape.

    ```python
    class Person(Shape, target_class=schema.Person):
        name: One[str] = literal_property(path=schema.name, required=True, max_length=80)
        knows: Many[Person] = object_property(path=schema.knows)
    ```

    A query reads the properties from the parameter of a function,
    `Person.select(lambda p: [p.name, p.knows.name])`. On an instance they are values: it describes
    a node to write, `Person.create(name="Moa", knows=[Person(name="Jinx")])`, or is one that was
    read.
    """

    id: _Id = _Id()
    label: One[str] = literal_property(rdfs.label)
    type: Many[Shape] = object_property(rdf.type)

    if not TYPE_CHECKING:
        # Type checkers make this from the properties.
        def __init__(self, /, **values: Any) -> None:
            self._id = None
            self._values = {}
            self._read = None
            shape = type(self).__shape__
            for name, value in values.items():
                if name != "id" and name not in shape.by_attribute:
                    raise unknown_property(shape, name)
                setattr(self, name, value)

    def __init_subclass__(
        cls,
        *,
        package: str | Package | None = None,
        name: str | None = None,
        target_class: Node | None = None,
        description: str | None = None,
        closed: bool | None = None,
        ignored_properties: Iterable[Node] = (),
        dependent: bool = False,
        shared_target_class: bool = False,
    ) -> None:
        """Declares a shape.

        - `package` is needed only when the module or its package has no `__linked_package__`.
          Without either it is the top-level Python package; in a script that is an error.
        - `name` is the name on the wire, when it is not that of the class.
        - `target_class` is the RDF class of the nodes.
        - `closed` allows no other properties than the declared and the `ignored_properties`.
        - `dependent` nodes are deleted with the node that owns them.
        - `shared_target_class` says that other shapes have the same target class on purpose.
        """
        super().__init_subclass__()
        if "__shape_info__" in vars(cls):
            return  # of a catalog
        if isinstance(package, str):
            package = registry.package_named(package)
        package = package or registry.package_of_module(cls.__module__)
        name = name or cls.__name__
        options = _Options(
            package.shape_iri(name),
            name,
            package,
            target_class,
            description,
            closed,
            listed(ignored_properties),
            dependent,
            shared_target_class,
        )
        _declare(cls, options)

    def __getitem__(self, name: str) -> Any:
        """Of a node that was read, a field by the name it has in the answer, such as that of a
        computed one: `person["friends"]` for `p.friends.size()`."""
        fields = self._values if self._read is None else self._read
        if name not in fields:
            raise KeyError(name)
        return fields[name]

    def __repr__(self) -> str:
        fields = self._read or self._values
        shape = type(self).__shape__
        names = {label: prop.attribute or label for label in fields if (prop := shape.find(label))}
        fields = {names.get(label, label): fields[label] for label in fields if label != "id"}
        values = [] if self._id is None else [f"id={self._id!r}"]
        values += (f"{name}={value!r}" for name, value in fields.items())
        return f"{type(self).__name__}({', '.join(values)})"


# --- reading a declaration ------------------------------------------------------------------

TAKEN = RESERVED | {name for name in vars(ShapeMeta) if not name.startswith("_")} | {"mro"}


def _declare(cls: type[Shape], options: _Options) -> None:
    for name, value in vars(cls).items():
        if isinstance(value, Property) and name.startswith("_"):
            raise ShapeError(
                f"{cls.__name__}.{name}: names with a leading underscore are for the library; "
                "give the attribute another and its label with `label=`"
            )
        if isinstance(value, Property) and name in TAKEN:
            raise ShapeError(
                f"{cls.__name__}.{name}: shapes use the name {name!r} themselves; call the "
                f"attribute {name}_, its label stays {name!r}"
            )
    type.__setattr__(cls, "__shape_options__", options)
    replaced = registry.register(cls.__iri__, cls)
    try:
        # Finds mistakes now rather than at the first query. A name of another module waits: a
        # shape with that name may still follow in this one.
        info = _info(cls, anywhere=False)
        if replaced is not None and "<locals>" in cls.__qualname__ and replaced.__shape__ != info:
            raise ShapeError(
                f"two different shapes {cls.__module__}.{cls.__qualname__} have the IRI "
                f"<{info.id}>; give each another name with `name=`"
            )
    except _UnresolvedError:
        pass  # an annotation names a shape that is declared later
    except Exception:
        registry.restore(cls.__iri__, replaced)
        raise


def class_of_data(
    info: ShapeInfo, parent: type[Shape], properties: Mapping[str, Property]
) -> type[Shape]:
    """A class for a shape that is not declared but came as data. It is not registered."""
    names = {
        **properties,
        "__module__": __name__,
        "__shape_info__": info,
        "__shape_options__": _Options(info.id, info.name, None, info.target_class),
    }
    cls: Any = ShapeMeta(info.name.replace("\0", ""), (parent,), names)
    found: type[Shape] = cls
    return found


class _UnresolvedError(ShapeError):
    """An annotation names something that does not exist (yet)."""


def _info(cls: Any, *, anywhere: bool) -> ShapeInfo:
    """The metadata, read once. `anywhere` also finds shapes that are not imported at run time."""
    info: ShapeInfo | None = cls.__dict__.get("__shape_info__")
    if info is None:
        info = _read_shape(cls, anywhere)
        type.__setattr__(cls, "__shape_info__", info)
    return info


def _read_shape(cls: type[Shape], anywhere: bool) -> ShapeInfo:
    options: _Options = cls.__dict__["__shape_options__"]
    assert options.package is not None
    parents = [base for base in cls.__bases__ if isinstance(base, ShapeMeta)]
    if len(parents) > 1:
        raise ShapeError(f"{cls.__name__} can extend one shape only")
    for base in cls.__mro__:
        if not isinstance(base, ShapeMeta):
            for name, value in vars(base).items():
                if isinstance(value, Property):
                    raise ShapeError(
                        f"{cls.__name__} would not get the property {name} of {base.__name__}, "
                        f"which is no shape; declare it in {cls.__name__}"
                    )
    parent = _info(parents[0], anywhere=anywhere) if parents else None
    is_child_of_root = parent is not None and parent.id == ROOT_SHAPE
    info = ShapeInfo(
        id=cls.__iri__,
        name=options.name,
        package=options.package.name,
        properties=(),
        parent=None if is_child_of_root else parent,
        target_class=options.target_class or (parent.target_class if parent else None),
        description=options.description,
        closed=options.closed,
        ignored_properties=options.ignored_properties,
        dependent=options.dependent,
        shared_target_class=options.shared_target_class,
        root=parent if is_child_of_root else parent and parent.root,
    )
    return replace(info, properties=tuple(_read_properties(cls, info, parent, anywhere)))


def _read_properties(
    cls: type[Shape], info: ShapeInfo, parent: ShapeInfo | None, anywhere: bool
) -> Iterator[PropertyInfo]:
    annotations = _annotations(cls)
    for name in annotations:
        given = isinstance(vars(cls).get(name), Property)
        if not given and _is_property_annotation(annotations[name]):
            raise ShapeError(
                f"{cls.__name__}.{name} needs a declaration: "
                "= literal_property(path=...) or = object_property(path=...)"
            )
    attributes: dict[str, str] = {}
    for name, declaration in vars(cls).items():
        if not isinstance(declaration, Property):
            continue
        same = attributes.setdefault(declaration.label, name)
        if same != name:
            raise ShapeError(
                f"{cls.__name__}.{same} and {cls.__name__}.{name} have the same label, "
                f"{declaration.label!r}; give one of them another with `label=`"
            )
        inherited = parent.find(declaration.label) if parent else None
        if inherited is not None and inherited.attribute != name:
            raise ShapeError(
                f"{cls.__name__}.{name} has the label of the inherited property "
                f"{inherited.attribute}, {declaration.label!r}; redeclare it under that name"
            )
        declared = None
        if name in annotations:
            declared = Declared.read(_evaluate(annotations[name], cls, name, anywhere))
        elif inherited is not None and declaration.options.disallowed:
            declared = Declared(One, inherited.python_type)
        if declared is None:
            raise ShapeError(
                f"{cls.__name__}.{name} needs a type: One[...], Many[...] or Ordered[...]"
            )
        found = property_info(info, declaration, declared, inherited)
        if inherited is None:
            check_new_label(info, found)
        yield found


def _is_property_annotation(annotation: object) -> bool:
    if isinstance(annotation, str):
        return annotation.startswith(("One[", "Many[", "Ordered["))
    return Declared.read(annotation) is not None


def _annotations(cls: type[Shape]) -> dict[str, Any]:
    try:
        return dict(cls.__annotations__)
    except NameError as error:  # from Python 3.14 on, annotations are evaluated here
        raise _unresolved(cls, "an annotation", error) from None


def _evaluate(annotation: Any, cls: type[Shape], name: str, anywhere: bool) -> Any:
    names = _Names(cls, anywhere)
    try:
        if isinstance(annotation, str):
            annotation = eval(annotation, {}, names)
        arguments = tuple(
            eval(argument.__forward_arg__, {}, names)
            if isinstance(argument, ForwardRef)
            else argument
            for argument in get_args(annotation)
        )
    except NameError as error:
        raise _unresolved(cls, name, error) from None
    counts: dict[Any, Any] = {One: One, Many: Many}
    generic = counts.get(get_origin(annotation))
    return generic[arguments] if generic and arguments else annotation


def _unresolved(cls: type[Shape], name: str, error: NameError) -> _UnresolvedError:
    return _UnresolvedError(
        f"{cls.__name__}: {name} uses {error.name!r}, which is not declared or imported"
    )


class _Names(Mapping[str, Any]):
    """What a name in an annotation means: a shape declared beside the class, a global of its
    module, a builtin, or any shape of that name (imported for type checkers only)."""

    def __init__(self, cls: type[Shape], anywhere: bool) -> None:
        self._globals = vars(sys.modules[cls.__module__])
        self._beside = {}
        scope = cls.__qualname__.rpartition(".")[0]
        self._anywhere: dict[str, list[type[Shape]]] = {}
        for shape in registry.declared():
            if anywhere:
                self._anywhere.setdefault(shape.__name__, []).append(shape)
            beside = (shape.__module__, shape.__qualname__.rpartition(".")[0])
            if beside == (cls.__module__, scope):
                self._beside[shape.__name__] = shape

    def __getitem__(self, name: str) -> Any:
        for names in (self._beside, self._globals, vars(builtins)):
            if name in names:
                return names[name]
        found = self._anywhere.get(name, [])
        own = [shape for shape in found if not registry.is_built_in(shape)] or found
        if len(own) > 1:
            modules = " and ".join(shape.__module__ for shape in own)
            raise ShapeError(f"{name} can be the shape of {modules}; import the one you mean")
        if not own:
            raise KeyError(name)
        return own[0]

    def __iter__(self) -> NoReturn:
        raise NotImplementedError

    def __len__(self) -> int:
        return len(self._globals)


_declare(
    Shape,
    _Options(ROOT_SHAPE, "Shape", Package(CORE_PACKAGE)),
)
