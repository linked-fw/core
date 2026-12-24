<?php

declare(strict_types=1);

namespace Linked;

enum TransactionState: string
{
    case Open = 'open';
    case Committed = 'committed';
    case RolledBack = 'rolledBack';
    /** Committed in some datasets, and not in others. */
    case Failed = 'failed';
}
