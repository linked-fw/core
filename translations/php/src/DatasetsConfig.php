<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\DatasetsConfigException;

/**
 * The file that names the stores of an application, `datasets.json`: the same one for every Linked library.
 *
 * ```json
 * {
 *   "_note": "a key that starts with _ is a comment",
 *   "datasets": {
 *     "main": {
 *       "store": "@_linked/server/shapes/quadstores/RemoteDataset",
 *       "config": { "url": "${DATA_URL:-http://localhost:3000}", "token": "${DATA_TOKEN}" }
 *     }
 *   }
 * }
 * ```
 *
 * ```php
 * $stores = DatasetsConfig::fromFile(__DIR__ . '/datasets.json')->loadStores();
 * LinkedStorage::setDefaultDataset($stores['main']);
 * ```
 *
 * The file says which stores there are. Which shapes go to which of them is said in code.
 *
 * @phpstan-type Entry array{store: string, config: array<array-key, mixed>|null, ...}
 * @phpstan-type StoreFactory \Closure(array<array-key, mixed>, string): Dataset
 */
final readonly class DatasetsConfig
{
    private function __construct(private \SensitiveParameterValue $content) {}

    /**
     * Reads the file.
     *
     * @param array<string, string>|null $env what the variables stand for; without it the environment
     */
    public static function fromFile(string $path, #[\SensitiveParameter] ?array $env = null): self
    {
        $json = is_file($path) ? @file_get_contents($path) : false;
        if ($json === false) {
            throw new DatasetsConfigException(\sprintf('There is no datasets config to read at "%s".', $path));
        }

        return self::parse($json, $env);
    }

    /**
     * Reads the text of the file: leaves out its comments, puts in the variables, and checks its form.
     *
     * `${NAME}` is a variable of the environment, and `${NAME:-other}` has a text for when it is not set or
     * empty. Without one, that is an error.
     *
     * @param array<string, string>|null $env what the variables stand for; without it the environment
     */
    public static function parse(#[\SensitiveParameter] string $json, #[\SensitiveParameter] ?array $env = null): self
    {
        try {
            $content = json_decode($json, flags: \JSON_THROW_ON_ERROR);
        } catch (\JsonException $error) {
            throw new DatasetsConfigException('Invalid datasets config: it is no JSON. ' . $error->getMessage());
        }
        if (!$content instanceof \stdClass) {
            throw new DatasetsConfigException('Invalid datasets config: expected a top-level JSON object');
        }
        $content = self::object($content, $env ?? $_ENV + getenv());
        if (!($content->datasets ?? null) instanceof \stdClass) {
            throw new DatasetsConfigException('Invalid datasets config: missing or malformed "datasets" section');
        }
        foreach (get_object_vars($content->datasets) as $alias => $entry) {
            self::check((string) $alias, $entry);
        }

        return new self(new \SensitiveParameterValue($content));
    }

    private static function check(string $alias, mixed $entry): void
    {
        $problem = match (true) {
            !$entry instanceof \stdClass => 'must be an object',
            !\is_string($entry->store ?? null) || $entry->store === '' => 'is missing a string "store" (npm import path)',
            !property_exists($entry, 'config') => null,
            $entry->config !== null && !$entry->config instanceof \stdClass => '"config" must be an object if present',
            default => null,
        };
        if ($problem !== null) {
            throw new DatasetsConfigException(\sprintf('Invalid datasets config: alias "%s" %s', $alias, $problem));
        }
        /** @var \stdClass $entry */
        if (!property_exists($entry, 'config')) {
            $entry->config = new \stdClass();
        }
    }

    /**
     * Makes the stores, by their names in the file.
     *
     * What `store` names is looked up, never loaded: whoever can write the file could run code otherwise. The
     * name of {@see RemoteDataset} is known. For others, and to make that one in another way, give a function
     * that gets the `config` of the entry and its name:
     *
     * ```php
     * $config->loadStores([
     *     'acme/archive' => fn (array $config) => new ArchiveDataset($config['path']),
     *     RemoteDataset::STORE => fn (array $config) => RemoteDataset::fromOptions($config, headers: $signIn->headers(...)),
     * ]);
     * ```
     *
     * @param array<string, StoreFactory> $factories by the name that `store` has
     *
     * @return array<string, Dataset>
     */
    public function loadStores(array $factories = []): array
    {
        $factories += [RemoteDataset::STORE => static fn(#[\SensitiveParameter] array $config) => RemoteDataset::fromOptions($config)];
        $stores = [];
        foreach ($this->toArray()['datasets'] as $alias => $entry) {
            $config = $entry['config'] ?? [];
            $unread = [
                ...\array_key_exists('graphs', $entry) ? ['graphs'] : [],
                ...array_map(static fn(string $key) => 'config.' . $key, array_keys(array_intersect_key(['ontologyGraph' => 'ontologyGraph', 'shapeGraph' => 'shapeGraph'], $config))),
            ];
            if ($unread !== []) {
                trigger_error(\sprintf('The datasets config has %s at "%s", which nothing reads: named graphs are not set per store.', implode(' and ', $unread), $alias), \E_USER_WARNING);
            }
            $factory = $factories[$entry['store']] ?? throw new DatasetsConfigException(\sprintf(
                'loadStores: alias "%s" (%s): there is no store of that name. Give a function that makes it: loadStores([\'%2$s\' => fn (array $config) => new …]). Known are: %s.',
                $alias,
                $entry['store'],
                implode(', ', array_keys($factories)),
            ));
            try {
                $stores[$alias] = $factory($config, (string) $alias);
            } catch (\Exception $error) {
                throw new DatasetsConfigException(\sprintf('loadStores: alias "%s" (%s): %s', $alias, $entry['store'], $error->getMessage()), previous: $error);
            }
        }

        return $stores;
    }

    /**
     * The whole of the file with its variables filled in, other sections included. It can hold secrets.
     *
     * @return array{datasets: array<string, Entry>, ...}
     */
    public function toArray(): array
    {
        /** @var array{datasets: array<string, Entry>, ...} it was checked when it was read */
        return self::plain($this->content->getValue());
    }

    /** @return array<string, string> the stores by name, without what they are configured with */
    public function __debugInfo(): array
    {
        return array_map(static fn(array $entry) => $entry['store'], $this->toArray()['datasets']);
    }

    /** @param array<array-key, mixed> $env */
    private static function object(\stdClass $object, #[\SensitiveParameter] array $env): \stdClass
    {
        $filled = new \stdClass();
        foreach (get_object_vars($object) as $key => $value) {
            if (!str_starts_with((string) $key, '_')) {
                $filled->{$key} = self::value($value, $env);
            }
        }

        return $filled;
    }

    /** @param array<array-key, mixed> $env */
    private static function value(mixed $value, #[\SensitiveParameter] array $env): mixed
    {
        return match (true) {
            $value instanceof \stdClass => self::object($value, $env),
            \is_array($value) => array_map(static fn(mixed $item) => self::value($item, $env), $value),
            \is_string($value) => self::text($value, $env),
            default => $value,
        };
    }

    /** @param array<array-key, mixed> $env */
    private static function text(string $text, #[\SensitiveParameter] array $env): string
    {
        return (string) preg_replace_callback('/\$\{([A-Z0-9_]+)(?::-([^}]*))?\}/', static function (array $match) use ($env): string {
            $value = $env[$match[1]] ?? null;

            return match (true) {
                \is_scalar($value) && (string) $value !== '' => (string) $value,
                isset($match[2]) => $match[2],
                default => throw new DatasetsConfigException(\sprintf('Required env var "%s" is not set and has no default (referenced in datasets config)', $match[1])),
            };
        }, $text);
    }

    /** @return ($value is \stdClass ? array<array-key, mixed> : mixed) */
    private static function plain(mixed $value): mixed
    {
        return match (true) {
            $value instanceof \stdClass => array_map(self::plain(...), get_object_vars($value)),
            \is_array($value) => array_map(self::plain(...), $value),
            default => $value,
        };
    }
}
