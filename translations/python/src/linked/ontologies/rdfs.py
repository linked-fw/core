"""RDF Schema: the terms the library uses. Others: `rdfs.ns("name")`."""

from ..nodes import create_name_space

NAMESPACE = "http://www.w3.org/2000/01/rdf-schema#"
ns = create_name_space(NAMESPACE)

subPropertyOf = ns("subPropertyOf")
subClassOf = ns("subClassOf")
range = ns("range")
isDefinedBy = ns("isDefinedBy")
label = ns("label")
comment = ns("comment")
Literal = ns("Literal")
Datatype = ns("Datatype")
Class = ns("Class")
Resource = ns("Resource")
