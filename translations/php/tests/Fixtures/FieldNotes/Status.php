<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

enum Status: string
{
    case Draft = 'draft';
    case Published = 'published';
    case Archived = 'archived';
}
