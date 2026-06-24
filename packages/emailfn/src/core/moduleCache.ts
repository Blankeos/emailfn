export async function loadModule(path: string) {
  // Bust cache by appending timestamp
  const mod = await import(`${path}?${Date.now()}`)
  return mod
}
