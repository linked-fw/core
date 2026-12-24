"""The vocabularies the library uses, as modules of terms: `from linked.ontologies import xsd`.

A module of terms has `NAMESPACE`, the function `ns` from a name to its term, and a constant per
term: `xsd.string`, `shacl.class_` (with `_` after a word that Python reserves).
"""

from . import graphs, linked_core, owl, prov, rdf, rdfs, sd, shacl, xsd

__all__ = ["graphs", "linked_core", "owl", "prov", "rdf", "rdfs", "sd", "shacl", "xsd"]
