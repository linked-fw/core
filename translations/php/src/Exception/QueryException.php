<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A query asks for something that does not exist, or that the wire format cannot say. */
final class QueryException extends \LogicException implements LinkedException {}
