<?php
require_once __DIR__ . "/../_partials/brand.php";

# emailfn: firstName @example "Ana"
function render(string $firstName, string $url = HOME_URL, ?string $note = null, float $ratio = 1.5, array $tags = []): string {
  echo "debug output";
  return "<p>$firstName|$url|" . ($note ?? "none") . "|$ratio|" . count($tags) . "</p>";
}
