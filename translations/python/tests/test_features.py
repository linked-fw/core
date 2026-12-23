"""`FEATURES.md` says the truth about the features of the contract."""

import re

import contract
import shapes_corpus
import test_corpus
import test_shapes_corpus  # noqa: F401 -- fills the cases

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
    written = test_corpus.written_cases() | shapes_corpus.CASES.keys()
    for row in ROWS:
        cases = set(FEATURES[row["id"]]["cases"])
        assert row["status"] in {"done", "todo", "n/a"}
        assert (row["status"] == "done") == (cases <= written), row["id"]


def test_the_named_tests_exist() -> None:
    for row in ROWS:
        files = re.findall(r"`([^`]+\.py)`", row["tests"])
        assert files, row["id"]
        for file in files:
            path = contract.ROOT / "tests" / file
            assert path.exists(), file
            if file.startswith(("corpus/", "shapes_corpus/")):
                assert f'"{row["id"]}"' in path.read_text(encoding="utf-8")
