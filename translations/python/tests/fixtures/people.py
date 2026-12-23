"""The shapes core's own tests use, which the corpus takes over."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal

from linked import Many, Namespace, One, Shape, prop, xsd

__linked_package__ = "@_linked/core"

props = Namespace("https://example.org/props/")
types = Namespace("https://example.org/types/")


class Person(Shape, target_class=types.Person):
    name: One[str] = prop(props.name)
    hobby: One[str] = prop(props.hobby)
    nick_names: Many[str] = prop(props.nickName)
    birth_date: One[datetime] = prop(props.birthDate)
    is_real_person: One[bool] = prop(props.isRealPerson)
    best_friend: One[Person] = prop(props.bestFriend)
    friends: Many[Person] = prop(props.hasFriend)
    pets: Many[Pet] = prop(props.hasPet)
    first_pet: One[Pet] = prop(props.hasPet)
    plural_test_prop: Many[Person] = prop(props.pluralTestProp)


class Employee(Person, target_class=types.Employee):
    name: One[str] = prop()
    best_friend: One[Employee] = prop()
    department: One[str] = prop(props.employeeDepartment)


class Pet(Shape, target_class=types.Pet):
    best_friend: One[Pet] = prop(props.bestFriend)


class Dog(Pet, target_class=types.Dog):
    guard_dog_level: One[int] = prop(props.guardDogLevel)


class Metric(Shape, target_class=types.Metric):
    score: One[Decimal | float] = prop(props.metricScore, datatype=xsd.decimal)
    rating: One[float] = prop(props.metricRating)
    views: One[int] = prop(props.metricViews, datatype=xsd.long)
    count: One[int] = prop(props.metricCount)
    joined_on: One[date] = prop(props.metricJoinedOn)
    scores: Many[Decimal] = prop(props.metricScores)
