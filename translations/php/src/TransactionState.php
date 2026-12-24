<?php

declare(strict_types=1);

namespace Linked;

enum TransactionState: string
{
    case Open = 'open';
    case Committed = 'committed';
    /** Ended without a commit, and nothing that it wrote is kept. */
    case RolledBack = 'rolledBack';
    /**
     * What it wrote is kept in part: it was committed in some datasets and not in others, or it was rolled back
     * after it had written to a dataset without transactions.
     */
    case Failed = 'failed';
    /** The commit was sent and not answered: what the transaction wrote is there, or it is not. */
    case Unknown = 'unknown';
}
