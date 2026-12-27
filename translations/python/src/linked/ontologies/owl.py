"""OWL: the terms the library uses. Others: `owl.ns("name")`."""

from ..nodes import create_name_space

NAMESPACE = "http://www.w3.org/2002/07/owl#"
ns = create_name_space(NAMESPACE)

ObjectProperty = ns("ObjectProperty")
DataProperty = ns("DataProperty")
DatatypeProperty = ns("DatatypeProperty")
equivalentClass = ns("equivalentClass")
