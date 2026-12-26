<?php

declare(strict_types=1);

/*
 * Two data servers for the example, in one process: `php examples/bookshop/server.php`, and Ctrl-C to stop. They keep
 * nothing and compute nothing: each has the one answer below for a kind of query. What they are asked is printed.
 */

const BOOK = 'https://bookshop.example/data/book/1';

$answers = [
    'books' => [
        'ping' => ['ok' => true],
        'createQuery' => ['id' => BOOK, 'title' => 'North by Ferry'],
        'readQuery' => [[
            'id' => BOOK,
            'title' => 'North by Ferry',
            'price' => 14.5,
            'published' => ['__dt' => '2024-03-01T00:00:00.000Z'],
            'author' => ['id' => 'https://bookshop.example/data/author/moa', 'name' => 'Moa Berg'],
            'chapters' => [['id' => BOOK . '/1', 'title' => 'Harbour'], ['id' => BOOK . '/2', 'title' => 'Open sea']],
        ]],
        'updateQuery' => ['updated' => [], 'count' => 0],
    ],
    'customers' => [
        'ping' => ['ok' => true],
        'readQuery' => [['id' => 'https://bookshop.example/customer/7', 'name' => 'Quinn'], ['id' => 'https://bookshop.example/customer/9', 'name' => 'Jinx']],
        'updateQuery' => ['id' => 'https://bookshop.example/customer/7'],
    ],
];

$listeners = [];
foreach (['books' => $argv[1] ?? '4000', 'customers' => $argv[2] ?? '4001'] as $name => $port) {
    $listeners[$name] = stream_socket_server("tcp://127.0.0.1:$port", $code, $error) ?: exit("Port $port: $error\n");
    echo $name, ': http://', stream_socket_get_name($listeners[$name], false), "\n";
}

for (;;) {
    [$ready, $none] = [$listeners, null];
    stream_select($ready, $none, $none, null);
    foreach ($ready as $name => $listener) {
        $connection = stream_socket_accept($listener);
        if ($connection === false) {
            continue;
        }
        stream_set_timeout($connection, 5);
        $call = basename(explode(' ', (string) fgets($connection))[1] ?? '');
        $length = 0;
        while (trim($header = (string) fgets($connection)) !== '') {
            $length = stripos($header, 'content-length:') === 0 ? (int) substr($header, 15) : $length;
        }
        $query = $length > 0 ? (string) stream_get_contents($connection, $length) : '';
        echo $name, ' ', $call, ' ', \strlen($query) > 400 ? substr($query, 0, 400) . '…' : $query, "\n";
        // For sync.php: there are no ontologies and shapes yet, and those that come are taken.
        $answer = match (true) {
            preg_match('~linked\.cm/shape/core/(?:ShapesGraph|OntologyGraph|OntologySync)"~', $query) === 1, str_contains($query, 'https://linked.cm/shape/core/NodeShape","fields"') => [],
            str_contains($query, '"op":"ask"') => true,
            $call === 'graphQuery' => ['graph' => preg_match('/"graph":"([^"]+)"/', $query, $match) === 1 ? $match[1] : '', 'changed' => true],
            default => $answers[$name][$call] ?? null,
        };
        $body = json_encode($answer ?? ['error' => "The example has no answer to $call."], \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_SLASHES);
        fwrite($connection, ($answer === null ? "HTTP/1.1 501 Not Implemented\r\n" : "HTTP/1.1 200 OK\r\n") . "content-type: application/json\r\nconnection: close\r\ncontent-length: " . \strlen($body) . "\r\n\r\n" . $body);
        fclose($connection);
    }
}
