"""`FEATURES.md` says the truth about the features of the contract."""

import re

import contract
import test_corpus

ROW = re.compile(r"^\| `(?P<id>[a-z.-]+)` \| (?P<status>\S+) \| (?P<dsl>.+) \| (?P<tests>.*) \|$")
FEATURES = {
    feature["id"]: feature
    for feature in contract.read("features.json")["features"]
    if feature["layer"] == "dsl"
}
ROWS = [
    match
    for line in (contract.ROOT / "FEATURES.md").read_text(encoding="utf-8").splitlines()
    if (match := ROW.match(line))
]


def test_every_feature_has_a_row() -> None:
    assert [row["id"] for row in ROWS] == list(FEATURES)


def test_statuses() -> None:
    written = test_corpus.written_cases()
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
            if file.startswith("corpus/"):
                assert f'"{row["id"]}"' in path.read_text(encoding="utf-8")
