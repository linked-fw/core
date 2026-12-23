<?php

declare(strict_types=1);

namespace Linked\Shacl;

/** One shape that a sync has to write, or to delete. Nothing is sent before `run()`. */
final readonly class SyncTask
{
    /**
     * @internal
     *
     * @param \Closure(): void $run
     */
    public function __construct(
        /** The IRI of the shape. */
        public string $shape,
        /** Whether it deletes a shape that is in the store only. */
        public bool $isDelete,
        private \Closure $run,
    ) {}

    /** What the dataset throws comes through; then nothing more was sent for this shape. */
    public function run(): void
    {
        ($this->run)();
    }
}
