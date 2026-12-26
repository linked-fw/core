"""The contract is the one this library is written against. A changed one needs a new look."""

import hashlib
import json

import contract
import linked

LOCK = json.loads((contract.ROOT / "contract.lock.json").read_text(encoding="utf-8"))


def digest() -> str:
    """The digest over every file that defines the contract, as `version.json` describes it."""
    files = []
    for path in contract.CONTRACT.rglob("*"):
        relative = path.relative_to(contract.CONTRACT)
        hidden = any(part.startswith(".") for part in relative.parts)
        if path.is_file() and not hidden and path.suffix != ".md" and path.name != "version.json":
            files.append((relative.as_posix(), hashlib.sha256(path.read_bytes()).hexdigest()))
    files.sort(key=lambda file: file[0].encode())
    listing = "".join(f"{name}\n{hash_}\n" for name, hash_ in files)
    return hashlib.sha256(listing.encode()).hexdigest()


def test_wire_version() -> None:
    version = contract.read("version.json")
    assert version["wireVersion"] == linked.WIRE_VERSION
    assert version["contractVersion"] == LOCK["contractVersion"]


def test_digest() -> None:
    assert LOCK["digest"] == contract.read("version.json")["digest"]
    assert LOCK["digest"] == digest()
