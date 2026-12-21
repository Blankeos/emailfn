/** Build the platform-specific command that opens `url` in the default browser. */
export function browserOpenCommand(url: string, platform: NodeJS.Platform = process.platform) {
  if (platform === "darwin") return ["open", url]
  if (platform === "win32") return ["cmd", "/c", "start", "", url]
  return ["xdg-open", url]
}

export type OpenBrowserOptions = {
  platform?: NodeJS.Platform
  /** Override the process spawner in tests. */
  spawn?: (command: string[]) => unknown
}

/** Open a URL in the default browser without blocking or throwing. */
export function openBrowser(url: string, options: OpenBrowserOptions = {}): boolean {
  const command = browserOpenCommand(url, options.platform)

  try {
    if (options.spawn) {
      options.spawn(command)
      return true
    }

    const child = Bun.spawn(command, {
      stdin: "ignore",
      stdout: "ignore",
      stderr: "ignore",
    })
    child.unref()
    return true
  } catch {
    return false
  }
}
