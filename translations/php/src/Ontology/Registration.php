<?php

declare(strict_types=1);

namespace Linked\Ontology;

use Linked\Exception\ShapeException;

/** One ontology as a package registered it. */
final readonly class Registration
{
    /**
     * @internal
     *
     * @param class-string<Term> $ontology  the enum of its terms
     * @param list<string>       $files     its Turtle files, as given
     * @param string             $directory what they are relative to
     */
    public function __construct(
        public string $packageName,
        public string $name,
        public string $namespace,
        public ?string $suggestedPrefix,
        public string $ontology,
        public array $files,
        private string $directory,
    ) {}

    /** @return list<Term> */
    public function terms(): array
    {
        return $this->ontology::cases();
    }

    /** @return array<string, string> the text of the Turtle files, by the names they were given with */
    public function load(): array
    {
        $texts = [];
        foreach ($this->files as $file) {
            $path = $this->directory . '/' . $file;
            // `@`, for the exception says it.
            $text = is_file($path) ? @file_get_contents($path) : throw new ShapeException(\sprintf('The ontology "%s" of %s names the data file %s, which is not there.', $this->name, $this->packageName, $path));
            $texts[$file] = \is_string($text) ? $text : throw new ShapeException(\sprintf('The data file %s, of the ontology "%s" of %s, cannot be read.', $path, $this->name, $this->packageName));
        }

        return $texts;
    }
}
