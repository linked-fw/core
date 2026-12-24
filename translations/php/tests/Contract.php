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

    /** Whether the contract has cases of this layer. */
    public static function has(string $layer): bool
    {
        return is_dir(self::directory() . '/cases/' . $layer);
    }

    /** @return list<array<mixed>> the cases of a layer */
    public static function cases(string $layer): array
    {
        $cases = [];
        foreach (glob(self::directory() . '/cases/' . $layer . '/*.json') ?: [] as $file) {
            $read = self::read('cases/' . $layer . '/' . basename($file))['cases'] ?? null;
            foreach (\is_array($read) ? $read : [] as $case) {
                $cases[] = \is_array($case) ? $case : throw new \UnexpectedValueException($file . ' has a case that is no object.');
            }
        }

        return $cases;
    }

    /** @return iterable<string, array{array<mixed>}> what a test takes, by the id of the case */
    public static function provide(string $layer): iterable
    {
        if (!self::has($layer)) {
            yield 'of a later contract' => [[]];
        }
        foreach (self::cases($layer) as $case) {
            yield (\is_string($case['id'] ?? null) ? $case['id'] : throw new \UnexpectedValueException('A case has no id.')) => [$case];
        }
    }

    /** @return array<mixed> */
    public static function read(string $file): array
    {
        $data = json_decode((string) file_get_contents(self::directory() . '/' . $file), true, flags: \JSON_THROW_ON_ERROR);

        return \is_array($data) ? $data : throw new \UnexpectedValueException($file . ' holds no object.');
    }
}
