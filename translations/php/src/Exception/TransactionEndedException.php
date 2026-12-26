<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A transaction was used after its end. */
final class TransactionEndedException extends QueryException {}
