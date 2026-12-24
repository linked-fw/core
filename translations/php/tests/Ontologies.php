<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Ontology\Registration;
use Linked\Ontology\Sd;
use Linked\PackageRegistry;

/** Ontologies that are registered for a while, with files that are made for it. */
final class Ontologies
{
    /**
     * Only these are registered, not that of Linked itself either.
     *
     * @template T
     *
     * @param list<array{string, string, string, array<string, string|null>}> $ontologies package, name, namespace, and the text of each file; null for one that is not there
     * @param \Closure(): T                                                   $run
     *
     * @return T
     */
    public static function with(array $ontologies, \Closure $run): mixed
    {
        $root = sys_get_temp_dir() . '/linked-ontologies-' . bin2hex(random_bytes(6));
        $registrations = [];
        foreach ($ontologies as $i => [$package, $name, $namespace, $files]) {
            mkdir("$root/$i/src", recursive: true);
            mkdir("$root/$i/data");
            foreach ($files as $file => $text) {
                $text === null ?: file_put_contents("$root/$i/src/$file", $text);
            }
            // The terms are of no matter here, so any enum will do.
            $registrations["$package\0$name"] = new Registration($package, $name, $namespace, null, Sd::class, array_keys($files), "$root/$i/src");
        }
        $registry = new \ReflectionProperty(PackageRegistry::class, 'ontologies');
        $before = $registry->getValue();
        $registry->setValue(null, $registrations);
        try {
            return $run();
        } finally {
            $registry->setValue(null, $before);
            foreach ($ontologies as $i => [, , , $files]) {
                foreach (array_keys(array_filter($files, \is_string(...))) as $file) {
                    unlink("$root/$i/src/$file");
                }
                rmdir("$root/$i/src");
                rmdir("$root/$i/data");
                rmdir("$root/$i");
            }
            $ontologies === [] ?: rmdir($root);
        }
    }
}
