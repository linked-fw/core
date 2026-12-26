"""`FEATURES.md` says the truth about the features of the contract."""

import re

import contract
import corpus
import shapes_corpus
import test_catalogs
import test_config
import test_ontologies
import test_ontology_sync
import test_results
import test_routing
import test_shape_graphs
import test_shapes_corpus  # noqa: F401 -- fills the cases
import test_store_cases

corpus.load()
ROW = re.compile(r"^\| `(?P<id>[a-z.-]+)` \| (?P<status>\S+) \| (?P<dsl>.+) \| (?P<tests>.*) \|$")
FEATURES = {feature["id"]: feature for feature in contract.read("features.json")["features"]}
ROWS = [
    match
    for line in (contract.ROOT / "FEATURES.md").read_text(encoding="utf-8").splitlines()
    if (match := ROW.match(line))
]


def test_every_feature_has_a_row() -> None:
    assert [row["id"] for row in ROWS] == list(FEATURES)


def test_statuses() -> None:
    written = corpus.ALL.union(
        shapes_corpus.CASES,
        test_ontologies.ONTOLOGY_CASES,
        test_results.CASES,
        test_store_cases.CASES,
        test_routing.CASES,
        test_config.CASES,
        test_shape_graphs.TARGETS,
        test_shape_graphs.CASES,
        test_ontology_sync.CASES,
        test_ontology_sync.TURTLE,
        test_catalogs.CASES,
    )
    for row in ROWS:
        cases = set(FEATURES[row["id"]]["cases"])
        assert row["status"] in {"done", "todo", "n/a"}
        assert (row["status"] == "done") == (cases <= written), row["id"]


def test_the_named_tests_exist() -> None:
    for row in ROWS:
        files = re.findall(r"`([^`]+\.py)`", row["tests"])
        assert files or row["status"] != "done", row["id"]
        for file in files:
            path = contract.ROOT / "tests" / file
            assert path.exists(), file
            if file.startswith(("corpus/", "shapes_corpus/")):
                assert f'"{row["id"]}"' in path.read_text(encoding="utf-8")
