<?php

declare(strict_types=1);

namespace Linked\Exception;

/** The file that names the stores cannot be used, or one of its stores cannot be made. */
final class DatasetsConfigException extends \RuntimeException implements LinkedException {}
