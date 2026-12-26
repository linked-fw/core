<?php

declare(strict_types=1);

namespace Linked\Meta;

/** What the values of a property are by its attribute: those of the property itself, or the members of its list. */
enum ValueKind
{
    case Literals;
    case Nodes;
    /** Literals and nodes mixed. */
    case Anything;
}
