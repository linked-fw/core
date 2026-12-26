"""RDF: the terms the library uses. Others: `rdf.ns("name")`."""

from ..nodes import create_name_space

NAMESPACE = "http://www.w3.org/1999/02/22-rdf-syntax-ns#"
ns = create_name_space(NAMESPACE)

langString = ns("langString")
type = ns("type")
Property = ns("Property")
List = ns("List")
rest = ns("rest")
first = ns("first")
nil = ns("nil")
JSON = ns("JSON")
