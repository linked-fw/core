<?php

declare(strict_types=1);

namespace Linked\Extension;

use Linked\NodeReference;
use Linked\Query\LiteralSet;
use Linked\Query\TypedExpression;
use Linked\TypedLiteral;

/** A datatype that an extension has a class for, and what its properties can be asked. */
final readonly class ExtensionDatatype
{
    public string $datatype;

    /**
     * @param string|NodeReference                                                        $datatype   its IRI
     * @param class-string<TypedLiteral&ParsedLiteral>                                    $value      what a literal of it is in PHP; a property with this type has the datatype
     * @param class-string<TypedExpression>                                               $expression what a property with one value is in a query: the class with the functions
     * @param class-string<LiteralSet<covariant TypedLiteral, covariant TypedExpression>> $set        what one with many is: the class with the aggregates
     */
    public function __construct(
        string|NodeReference $datatype,
        public string $value,
        public string $expression = TypedExpression::class,
        public string $set = LiteralSet::class,
    ) {
        $this->datatype = $datatype instanceof NodeReference ? $datatype->iri() : $datatype;
    }
}
