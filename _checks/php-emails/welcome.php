<?php
# emailfn: name @example "friend"
# emailfn: count @example 3
# emailfn: subscribed @example true
function render(string $name, int $count, bool $subscribed): string {
  $subscribedLabel = $subscribed ? "yes" : "no";
  return "<h1>Hello " . strtoupper(trim($name)) . "</h1><p>Count: " . $count . "</p><p>Subscribed: " . $subscribedLabel . "</p>";
}
