"""Ontology modules, their registration, and prefixes."""

from __future__ import annotations

import importlib
import keyword
import pkgutil
import re
from collections.abc import Callable, Iterator
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

import contract
from linked import (
    Node,
    OntologyDeclaration,
    Package,
    Prefix,
    ShapeError,
    UnknownPrefixError,
    create_name_space,
    get_registered_ontologies,
    ontologies,
    ontology,
    suggested_prefixes,
)
from linked.nodes import is_absolute_iri
from linked.ontologies import linked_core, rdf, rdfs, shacl, xsd
from linked.ontology import term_names

MODULES = {
    found.name: importlib.import_module(f"linked.ontologies.{found.name}")
    for found in pkgutil.iter_modules(ontologies.__path__)
}


@pytest.fixture(autouse=True)
def registry_as_before() -> Iterator[None]:
    prefixes, registered = Prefix.to_map(), dict(ontology._registered)
    yield
    Prefix.load(prefixes)
    ontology._registered.clear()
    ontology._registered.update(registered)


def terms_of(module: ModuleType) -> dict[str, Node]:
    return {name: term for name, term in vars(module).items() if isinstance(term, Node)}


# --- modules


def test_terms_are_nodes() -> None:
    assert rdf.type == Node("http://www.w3.org/1999/02/22-rdf-syntax-ns#type")
    assert xsd.integer.id == "http://www.w3.org/2001/XMLSchema#integer"
    assert shacl.class_.id == "http://www.w3.org/ns/shacl#class"
    assert rdfs.ns("Class") == rdfs.Class
    assert linked_core.NAMESPACE == "https://linked.cm/ont/core/"


@pytest.mark.parametrize("name", set(MODULES) - {"graphs"})
def test_a_module_has_the_terms_of_one_namespace(name: str) -> None:
    module = MODULES[name]
    terms = terms_of(module)
    assert terms
    for constant, term in terms.items():
        assert is_absolute_iri(term.id)
        assert term.id.startswith(module.NAMESPACE)
        assert term_names([term.id.removeprefix(module.NAMESPACE)]) == {
            term.id.removeprefix(module.NAMESPACE): constant
        }


VOCABULARIES: list[dict[str, Any]] = contract.read("ontologies.json")["vocabularies"]


@pytest.mark.parametrize("vocabulary", VOCABULARIES, ids=lambda one: one["name"])
def test_a_vocabulary_of_the_contract(vocabulary: dict[str, Any]) -> None:
    module = MODULES[{"core": "linked_core"}.get(vocabulary["name"], vocabulary["name"])]
    assert {term.id for term in terms_of(module).values()} == {
        term["iri"] for term in vocabulary["terms"]
    }
    for term in vocabulary["terms"]:
        assert module.ns(term["iri"].removeprefix(module.NAMESPACE)) == Node(term["iri"])


def test_the_graphs_of_the_contract() -> None:
    known = {term.id for term in terms_of(MODULES["graphs"]).values()}
    assert {graph["iri"] for graph in contract.read("ontologies.json")["graphs"]} == known


def test_a_name_space_makes_nodes() -> None:
    ns = create_name_space("https://example.org/")
    assert ns("a-b") == Node("https://example.org/a-b")


def test_names_that_are_no_identifiers() -> None:
    assert term_names(["Person", "3DModel", "ISO639-2", "class", "-x", "größe"]) == {
        "Person": "Person",
        "3DModel": "_3DModel",
        "ISO639-2": "ISO639_2",
        "class": "class_",
        "-x": "_x",
        "größe": "größe",
    }
    with pytest.raises(ShapeError, match="'foo-bar' and 'foo_bar' both get the name foo_bar"):
        term_names(["foo-bar", "foo_bar"])


ONTOLOGY_CASES = contract.layer("ontologies")
OTHER_RESERVED = set(contract.read("ontologies.json")["reserved"])


@pytest.mark.parametrize("case", [c for c in ONTOLOGY_CASES if "ontologies.names" in c])
def test_names_as_in_core(case: str) -> None:
    names, expected = ONTOLOGY_CASES[case]["names"], ONTOLOGY_CASES[case].get("named")
    if expected is None:
        with pytest.raises(ShapeError, match="both get the name"):
            term_names(names)
        return
    # Which words are reserved differs per language.
    own = [
        name if name in OTHER_RESERVED and not keyword.iskeyword(name) else given
        for name, given in zip(names, expected, strict=True)
    ]
    assert list(term_names(names).values()) == own


# --- registration


def declared(name: str = "birds", **options: Any) -> OntologyDeclaration:
    values: dict[str, Any] = {
        "namespace": "https://example.org/ont/birds/",
        "terms": {"Bird": Node("https://example.org/ont/birds/Bird"), "x": 1},
        **options,
    }
    return OntologyDeclaration(name=name, **values)


def test_a_registered_ontology(tmp_path: Path) -> None:
    (tmp_path / "birds.ttl").write_text("# é", encoding="utf-8")
    package = Package("ontologies-a")
    package.register_ontologies(
        [declared(data=["birds.ttl"], suggested_prefix="birds"), declared("plain")],
        str(tmp_path / "module.py"),
    )
    birds, plain = (one for one in get_registered_ontologies() if one.package_name == package.name)
    assert birds.load() == ("# é",)
    assert dict(birds.terms) == {"Bird": Node("https://example.org/ont/birds/Bird")}
    assert (plain.files, plain.load()) == ((), ())
    assert [s.prefix for s in suggested_prefixes() if s.package_name == package.name] == ["birds"]
    # A suggestion registers nothing.
    assert "birds" not in Prefix.to_map()


def test_the_library_registers_its_own() -> None:
    assert ("@_linked/core", "core") in {
        (one.package_name, one.name) for one in get_registered_ontologies()
    }


@pytest.mark.parametrize("case", [c for c in ONTOLOGY_CASES if "ontologies.register" in c])
def test_registration_as_in_core(case: str) -> None:
    expected = ONTOLOGY_CASES[case]
    packages = {step["package"] for step in expected["register"]}
    before = len(get_registered_ontologies())
    for number, step in enumerate(expected["register"]):
        given = step["ontologies"]
        many: Any = [read(one) for one in given] if isinstance(given, list) else read(given)
        place = None if step.get("withoutBase") else __file__
        if expected.get("error", {}).get("call") == number:
            with pytest.raises(ShapeError, match=re.escape(step["package"])):
                Package(step["package"]).register_ontologies(many, place)
        else:
            Package(step["package"]).register_ontologies(many, place)
    registered = [one for one in get_registered_ontologies() if one.package_name in packages]
    if not expected["registered"]:
        assert len(get_registered_ontologies()) == before
    assert [
        {
            "package": one.package_name,
            "name": one.name,
            "namespace": one.namespace,
            "data": [str(file.relative_to(Path(__file__).parent)) for file in one.files],
            "terms": {name: term.id for name, term in one.terms.items()},
        }
        for one in registered
    ] == expected["registered"]
    assert [
        {"package": s.package_name, "name": s.name, "namespace": s.namespace, "prefix": s.prefix}
        for s in suggested_prefixes()
        if s.package_name in packages
    ] == expected["suggested"]


def read(given: dict[str, Any]) -> OntologyDeclaration:
    terms = {name: Node(term["id"]) for name, term in given.get("terms", {}).items()}
    return OntologyDeclaration(
        name=given.get("name"),  # type: ignore[arg-type]
        namespace=given["namespace"],
        terms=terms,
        data=given.get("data"),
        suggested_prefix=given.get("suggestedPrefix"),
    )


# --- prefixes


def test_an_unknown_prefix_is_named() -> None:
    Prefix.load({"ex": "https://example.org/"})
    assert Prefix.to_full("ex:a") == "https://example.org/a"
    with pytest.raises(UnknownPrefixError) as caught:
        Prefix.to_full("foaf:name")
    assert (caught.value.prefix, caught.value.value) == ("foaf", "foaf:name")
    # A map of another program, for one call.
    assert Prefix.to_full("foaf:name", {"foaf": "urn:foaf:"}) == "urn:foaf:name"
    assert Prefix.to_prefixed_if_possible("urn:x", {}) == "urn:x"


def test_one_prefix_at_a_time() -> None:
    Prefix.load({"a": "https://a.example/"})
    Prefix.add("b", "https://b.example/")
    Prefix.delete("a")
    assert Prefix.to_map() == {"b": "https://b.example/"}
    Prefix.clear()
    assert Prefix.to_map() == {}


CALLS: dict[str, Callable[..., Any]] = {
    "toFull": Prefix.to_full,
    "toPrefixed": Prefix.to_prefixed,
    "toPrefixedIfPossible": Prefix.to_prefixed_if_possible,
    "isFullIri": Prefix.is_full_iri,
}


@pytest.mark.parametrize("case", [c for c in ONTOLOGY_CASES if "prefixes." in c])
def test_prefixes_as_in_core(case: str) -> None:
    expected = ONTOLOGY_CASES[case]
    Prefix.load(expected.get("before", {}))
    if "error" in expected:
        with pytest.raises(Exception, match=r"Prefix\.load") as caught:
            Prefix.load(expected["prefixes"])
        assert type(caught.value).__module__ == "linked.errors"
    else:
        Prefix.load(expected["prefixes"])
    for step in expected["calls"]:
        if "unknownPrefix" in step:
            with pytest.raises(UnknownPrefixError) as unknown:
                CALLS[step["call"]](step["value"])
            assert (unknown.value.prefix, unknown.value.value) == tuple(
                step["unknownPrefix"].values()
            )
        else:
            assert CALLS[step["call"]](step["value"]) == step["result"]
    assert Prefix.to_map() == expected["loaded"]
