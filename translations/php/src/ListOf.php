<?php

declare(strict_types=1);

namespace Linked;

/** What the members of an ordered list property (`list:`) are. */
enum ListOf
{
    case Literals;
    case Nodes;
    /** Literals and nodes mixed. */
    case Anything;
}
