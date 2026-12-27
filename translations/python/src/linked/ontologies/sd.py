"""SPARQL Service Description: the terms the library uses. Others: `sd.ns("name")`."""

from ..nodes import create_name_space

NAMESPACE = "http://www.w3.org/ns/sparql-service-description#"
ns = create_name_space(NAMESPACE)

NamedGraph = ns("NamedGraph")
name = ns("name")
