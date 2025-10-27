export async function loadModule(path: string) {
  // Bust cache by appending timestamp
  const mod = await import(`${path}?${Date.now()}`);
  return mod;
}

export function invalidateCache() {
  // No need for cache since we bust with timestamp
}
