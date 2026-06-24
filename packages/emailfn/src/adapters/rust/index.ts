import type { EmailAdapter, FileNode } from "../../types"
import { getEmailFiles } from "../../core/fileTree"

/**
 * Rust/WASM adapter: loads compiled .wasm email templates.
 * Each WASM module must export a `render(params: &str) -> String` function.
 *
 * TODO: implement WASM instantiation and rendering.
 */
export const rustAdapter: EmailAdapter = {
  name: "rust",
  extensions: [".wasm"],

  async render(_dir: string, _filename: string, _params: Record<string, unknown>) {
    return {
      html: "<p>Rust/WASM adapter not yet implemented</p>",
      contentType: "text/html",
    }
  },

  scan(dir: string): FileNode[] {
    return getEmailFiles(dir, this.extensions)
  },
}
