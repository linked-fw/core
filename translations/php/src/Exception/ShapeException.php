<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A shape is declared in a way that cannot be right, or is not known. */
final class ShapeException extends \LogicException implements LinkedException {}
