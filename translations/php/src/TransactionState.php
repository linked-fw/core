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
    /**
     * No clear answer came to the commit, or to a write in a dataset without transactions: what it wrote is there,
     * or it is not. Read the data again to know.
     */
    case Unknown = 'unknown';
}
