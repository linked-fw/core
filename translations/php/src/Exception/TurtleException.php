<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A text is no Turtle. */
final class TurtleException extends \RuntimeException implements LinkedException {}
