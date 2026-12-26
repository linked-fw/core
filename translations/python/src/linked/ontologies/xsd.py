"""The XML Schema datatypes: the terms the library uses. Others: `xsd.ns("name")`."""

from ..nodes import create_name_space

NAMESPACE = "http://www.w3.org/2001/XMLSchema#"
ns = create_name_space(NAMESPACE)

string = ns("string")
boolean = ns("boolean")
date = ns("date")
integer = ns("integer")
float = ns("float")
double = ns("double")
time = ns("time")
duration = ns("duration")
decimal = ns("decimal")
gYear = ns("gYear")
long = ns("long")
dateTime = ns("dateTime")
