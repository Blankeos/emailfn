/**
 * Built viewer files by path, base64 encoded. Empty when running from source, where the server
 * reads `dist/` instead; `scripts/build-bin.ts` fills it in for the standalone binary.
 */
export const embeddedViewer: Record<string, string> = {}
