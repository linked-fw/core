"""Shapes in a module without `from __future__ import annotations`: later names are quoted."""

from linked import Many, Namespace, One, Shape, prop

__linked_package__ = "quoted"

ex = Namespace("https://example.org/quoted/")


class Team(Shape, target_class=ex.Team):
    name: One[str] = prop(ex.name)
    lead: One["Member"] = prop(ex.lead)
    partners: Many["Team"] = prop(ex.partner)


class Member(Shape, target_class=ex.Member):
    team: One[Team] = prop(ex.team)


def test_quoted_names() -> None:
    query = Team.select(Team.lead.team.name, Team.partners.name)
    assert '"fields":["lead.team.name","partners.name"]' in query.to_json()
