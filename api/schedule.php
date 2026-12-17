<?php
/* The submission rounds, for the pages — GET only, nothing is stored.

   GET -> {ok: true, rounds: [{name, name_fr, opens_at,
          closes_at, opens_on, closes_on}, …]}, oldest round first.
          opens_at / closes_at are ISO dates with the Eastern offset (what the
          pages' data-opens-at / data-closes-at hold); opens_on / closes_on
          are the Eastern calendar days ('YYYY-MM-DD') the text is written
          from. /js/main.js reads this on every page that has something
          scheduled and brings the pill, the period cards, the dates in the
          text and the form's open/closed swap into line with it.

   The list is 'rounds' in api/config.php when that key is there, else the
   one committed in _lib.php (schedule_default_rounds) — see the "Submission
   rounds" block there. This endpoint only SHOWS the rounds: api/apply.php
   reads the same list itself and is the actual gate.

   No config.php at all (a fresh copy of the site) still answers, with the
   committed list: the pages must never depend on the form backend being set
   up. Nothing here is secret — it is what the pages print.

   Written PHP 7.4-compatible, like the rest of api/. */

require __DIR__ . '/_lib.php';

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method !== 'GET' && $method !== 'HEAD') {
    header('Allow: GET, HEAD');
    respond(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

$cfg = [];
$path = __DIR__ . '/config.php';
if (is_file($path) && is_readable($path)) {
    $loaded = require $path;
    if (is_array($loaded)) $cfg = $loaded;
}

http_response_code(200);
header('Content-Type: application/json; charset=utf-8');
/* A minute, like the host's own PHP cache: an edit to config.php shows up
   about as fast either way, and a busy page load does not ask twice. */
header('Cache-Control: public, max-age=60');
echo json_encode(['ok' => true, 'rounds' => schedule_public(schedule_rounds($cfg))],
    JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
