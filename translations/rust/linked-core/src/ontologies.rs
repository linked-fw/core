//! Vocabularies: the ones this library uses, and how you declare your own.
//!
//! [`ontology!`](crate::ontology!) declares one. Its terms are constants of the type
//! [`Iri`](crate::Iri), so a misspelt term does not compile, and they stand wherever a class, a
//! property or a node is named:
//!
//! ```
//! mod ontologies {
//!     linked_core::ontology! {
//!         /// The part of schema.org that this application uses.
//!         #[ontology(suggested_prefix = "schema")]
//!         pub mod schema = "https://schema.org/" { Person, name, knows }
//!     }
//! }
//!
//! use linked_core::{ontologies::xsd, prelude::*};
//! use ontologies::schema;
//!
//! #[derive(Shape)]
//! #[shape(target_class = schema::Person)]
//! struct Person {
//!     #[property(path = schema::name, datatype = xsd::string)]
//!     name: String,
//!     #[property(path = schema::knows)]
//!     knows: Vec<Person>,
//! }
//!
//! assert_eq!(schema::name.as_str(), "https://schema.org/name");
//! assert_eq!(schema::ns("birthDate").as_str(), "https://schema.org/birthDate");
//! ```
//!
//! Registering ontologies makes them known to the program, with the package they belong to:
//!
//! ```
//! # linked_core::ontology! {
//! #     #[ontology(suggested_prefix = "schema")]
//! #     pub mod schema = "https://schema.org/" { Person }
//! # }
//! use linked_core::{register_ontologies, suggested_prefixes, Prefix};
//!
//! register_ontologies([schema::ONTOLOGY])?;
//! // Prefixes are the choice of the application: nothing loads the suggested ones by itself.
//! Prefix::load(suggested_prefixes().iter().map(|suggested| (&suggested.prefix, &suggested.namespace)))?;
//! assert_eq!(Prefix::to_full("schema:Person")?, schema::Person.as_str());
//! # Ok::<(), linked_core::Error>(())
//! ```
//!
//! The modules here are declared in the same way. Their terms are those of the library, and
//! `xsd::ns("anyURI")` makes one that is not listed. A term that is no Rust name has the closest one:
//! `in_` and `type_` for `in` and `type`.

use crate::ontology;

ontology! {
    /// RDF: lists, types and properties.
    #[ontology(package = "@_linked/core")]
    pub mod rdf = "http://www.w3.org/1999/02/22-rdf-syntax-ns#" {
        langString, type, Property, List, rest, first, nil, JSON,
    }
}

ontology! {
    /// RDF Schema: classes, labels and comments.
    #[ontology(package = "@_linked/core")]
    pub mod rdfs = "http://www.w3.org/2000/01/rdf-schema#" {
        subPropertyOf, subClassOf, range, isDefinedBy, label, comment, Literal, Datatype, Class,
        Resource,
    }
}

ontology! {
    /// The datatypes of XML Schema.
    #[ontology(package = "@_linked/core")]
    pub mod xsd = "http://www.w3.org/2001/XMLSchema#" {
        string, boolean, date, integer, float, double, time, duration, decimal, gYear, long,
        dateTime,
    }
}

ontology! {
    /// SHACL: what shapes are stored with.
    #[ontology(package = "@_linked/core")]
    pub mod shacl = "http://www.w3.org/ns/shacl#" {
        class, datatype, declare, in, maxCount, minCount, inList, name, description, NodeShape,
        optional, Parameter, PrefixDeclaration, path, property, prefix, PropertyShape,
        targetClass, targetNode, targetObjectsOf, qualifiedValueShape, qualifiedMaxCount,
        qualifiedMinCount, targetSubjectsOf, and, not, xone, flags, deactivated, severity,
        PropertyGroup, or, node, nodeKind, Shape, equals, disjoint, hasValue, defaultValue, order,
        group, closed, ignoredProperties, alternativePath, inversePath, zeroOrMorePath,
        oneOrMorePath, zeroOrOnePath, BlankNode, IRI, Literal, BlankNodeOrIRI, BlankNodeOrLiteral,
        IRIOrLiteral, languageIn, lessThan, lessThanOrEquals, maxExclusive, maxInclusive,
        maxLength, minExclusive, minInclusive, minLength, pattern, uniqueLang, ValidationReport,
        conforms, ValidationResult, focusNode, sourceShape, resultSeverity, resultPath, value,
        message, resultMessage, detail, Violation, AbstractResult, sourceConstraintComponent,
        ClassConstraintComponent, NodeConstraintComponent, DatatypeConstraintComponent,
        MinLengthConstraintComponent, MaxLengthConstraintComponent,
        MinInclusiveConstraintComponent, MaxInclusiveConstraintComponent,
        MinExclusiveConstraintComponent, MaxExclusiveConstraintComponent,
        PatternConstraintComponent, InConstraintComponent, MinCountConstraintComponent,
        MaxCountConstraintComponent, NodeKindConstraintComponent, ClosedConstraintComponent,
        Warning, Info, result,
    }
}

ontology! {
    /// The part of OWL that this library reads.
    #[ontology(package = "@_linked/core")]
    pub mod owl = "http://www.w3.org/2002/07/owl#" {
        ObjectProperty, DatatypeProperty, DataProperty, equivalentClass,
    }
}

ontology! {
    /// Provenance.
    #[ontology(package = "@_linked/core")]
    pub mod prov = "http://www.w3.org/ns/prov#" {
        wasAttributedTo,
    }
}

ontology! {
    /// Named graphs, as the SPARQL service description has them.
    #[ontology(package = "@_linked/core")]
    pub mod sd = "http://www.w3.org/ns/sparql-service-description#" {
        NamedGraph, name,
    }
}

ontology! {
    /// The terms of this library itself.
    #[ontology(package = "@_linked/core", name = "core", suggested_prefix = "core", data = ["../data/core.ttl"])]
    pub mod linked_core = "https://linked.cm/ont/core/" {
        Package, OntologyPackage, AssetPackage, ShapeClass, definesShape, module, usesShapeClass,
        editInline, isExtending, contains, dependent, PathNode, displayRank, displayHidden,
        generated, generatedShape, shapeHash, sharedTargetClass, OntologySync, ontologyHash,
        OntologyStatus, Draft, ReadyForReview, Published, OntologyGraph, ShapesGraph, DraftGraph,
        contentHash, feedsHierarchy, package, version, packageHash, Component, SetComponent,
        ComponentsGraph, definesComponent, exportName, startShape, queryShape, query, commit,
    }
}

ontology! {
    /// The graph names that mean the same in every store. They can be read and never written.
    #[ontology(package = "@_linked/core")]
    pub mod graphs = "https://linked.cm/pkg/core/graph/" {
        /// Every triple that is in no named graph.
        default,
        /// Every triple of every graph.
        union,
        /// All ontology graphs.
        allOntologies = "all-ontologies",
        /// All shapes graphs.
        allShapes = "all-shapes",
        /// The records of the graphs themselves.
        registry,
    }
}
