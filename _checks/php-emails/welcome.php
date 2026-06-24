<?php
# emailfn: name @example "friend"
function render(string $name): string {
  return "<h1>Hello " . strtoupper(trim($name)) . "</h1>";
}
