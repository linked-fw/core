"""Shapes in a module without `from __future__ import annotations`: later names are quoted."""

from fixtures import Terms
from linked import Many, One, Shape, literal_property, object_property

__linked_package__ = "quoted"

ex = Terms("https://example.org/quoted/")


class Team(Shape, target_class=ex.Team):
    name: One[str] = literal_property(path=ex.name)
    lead: One["Member"] = object_property(path=ex.lead)
    partners: Many["Team"] = object_property(path=ex.partner)


class Member(Shape, target_class=ex.Member):
    team: One[Team] = object_property(path=ex.team)


def test_quoted_names() -> None:
    query = Team.select(lambda p: [p.lead.team.name, p.partners.name])
    assert '"fields":["lead.team.name","partners.name"]' in query.to_json()
