"""The shapes core's own tests use, which the corpus takes over."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal

from linked import Many, One, Shape, literal_property, object_property
from linked.ontologies import xsd

from . import Terms

__linked_package__ = "@_linked/core"

props = Terms("https://example.org/props/")
types = Terms("https://example.org/types/")


class Person(Shape, target_class=types.Person):
    name: One[str] = literal_property(path=props.name)
    hobby: One[str] = literal_property(path=props.hobby)
    nick_names: Many[str] = literal_property(path=props.nickName)
    birth_date: One[datetime] = literal_property(path=props.birthDate)
    is_real_person: One[bool] = literal_property(path=props.isRealPerson)
    best_friend: One[Person] = object_property(path=props.bestFriend)
    friends: Many[Person] = object_property(path=props.hasFriend)
    pets: Many[Pet] = object_property(path=props.hasPet)
    first_pet: One[Pet] = object_property(path=props.hasPet)
    plural_test_prop: Many[Person] = object_property(path=props.pluralTestProp)


class Employee(Person, target_class=types.Employee):
    name: One[str] = literal_property()
    best_friend: One[Employee] = object_property()
    department: One[str] = literal_property(path=props.employeeDepartment)


class Pet(Shape, target_class=types.Pet):
    best_friend: One[Pet] = object_property(path=props.bestFriend)


class Dog(Pet, target_class=types.Dog):
    guard_dog_level: One[int] = literal_property(path=props.guardDogLevel)


class Metric(Shape, target_class=types.Metric):
    score: One[Decimal | float] = literal_property(path=props.metricScore, datatype=xsd.decimal)
    rating: One[float] = literal_property(path=props.metricRating)
    views: One[int] = literal_property(path=props.metricViews, datatype=xsd.long)
    count: One[int] = literal_property(path=props.metricCount)
    joined_on: One[date] = literal_property(path=props.metricJoinedOn)
    scores: Many[Decimal] = literal_property(path=props.metricScores)
