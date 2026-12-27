"""PROV-O: the terms the library uses. Others: `prov.ns("name")`."""

from ..nodes import create_name_space

NAMESPACE = "http://www.w3.org/ns/prov#"
ns = create_name_space(NAMESPACE)

wasAttributedTo = ns("wasAttributedTo")
