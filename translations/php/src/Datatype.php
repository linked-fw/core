<?php

declare(strict_types=1);

namespace Linked;

/** The common XSD datatypes. Any other datatype is given by its IRI. */
enum Datatype: string
{
    /** A literal of any datatype: nothing is declared, and nothing is checked but that it is a literal. */
    case Any = 'http://www.w3.org/2000/01/rdf-schema#Literal';

    case String = 'http://www.w3.org/2001/XMLSchema#string';
    case Boolean = 'http://www.w3.org/2001/XMLSchema#boolean';
    case Integer = 'http://www.w3.org/2001/XMLSchema#integer';
    case Long = 'http://www.w3.org/2001/XMLSchema#long';
    case Decimal = 'http://www.w3.org/2001/XMLSchema#decimal';
    case Float = 'http://www.w3.org/2001/XMLSchema#float';
    case Double = 'http://www.w3.org/2001/XMLSchema#double';
    case Date = 'http://www.w3.org/2001/XMLSchema#date';
    case DateTime = 'http://www.w3.org/2001/XMLSchema#dateTime';
    case Time = 'http://www.w3.org/2001/XMLSchema#time';
}
