<?php

declare(strict_types=1);

namespace Linked\Tests;

/** The contract as files. The one place that knows where it is. */
final class Contract
{
    public static function directory(): string
    {
        return getenv('LINKED_CONTRACT_DIR') ?: \dirname(__DIR__, 2) . '/contract';
    }

    /** @return array<mixed> */
    public static function read(string $file): array
    {
        $data = json_decode((string) file_get_contents(self::directory() . '/' . $file), true, flags: \JSON_THROW_ON_ERROR);

        return \is_array($data) ? $data : throw new \UnexpectedValueException($file . ' holds no object.');
    }
}
