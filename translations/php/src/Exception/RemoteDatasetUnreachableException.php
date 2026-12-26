<?php

declare(strict_types=1);

namespace Linked\Exception;

/**
 * There is no data server at the address, or the connection broke. Of a write that had been sent it is not
 * known then whether it was done, and `$outcomeUnknown` is true; it is not sent again.
 */
final class RemoteDatasetUnreachableException extends RemoteDatasetException {}
