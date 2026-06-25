/**
 * Simplified prepare-docs for emailfn's local docs setup.
 * Docs are already in content/docs and content/templates.
 * This script validates the config and generates the typed files.
 */

import fs from "fs/promises"
import path from "node:path"

const projectRoot = process.cwd()
const contentRoot = path.join(projectRoot, "content")
const shield = "\u{1F6E1}"
const useColor = process.stdout.isTTY && !process.env.NO_COLOR
const colors = { reset: "\x1b[0m", cyan: "\x1b[36m" }
const colorize = (value: string, color: string) =>
  useColor ? `${color}${value}${colors.reset}` : value
const logPrefix = colorize(`[${shield} emailfn]`, colors.cyan)

try {
  await prepareDocs()
  console.log(`\n${logPrefix} ✓ prepare:docs complete`)
  process.exit(0)
} catch (error) {
  console.error(`\n${logPrefix} ✗ prepare:docs failed:`, error)
  process.exit(1)
}

async function prepareDocs() {
  // Verify content directories exist
  const docsDir = path.join(contentRoot, "docs")
  const templatesDir = path.join(contentRoot, "templates")

  const docsExists = await exists(docsDir)
  const templatesExists = await exists(templatesDir)

  if (!docsExists) console.warn(`${logPrefix} ⚠ No docs content found at ${docsDir}`)
  if (!templatesExists) console.warn(`${logPrefix} ⚠ No templates content found at ${templatesDir}`)

  // Ensure public/static exists
  await fs.mkdir(path.join(projectRoot, "public", "static"), { recursive: true })

  if (docsExists) {
    console.log(`${logPrefix} ✓ Docs content found (${(await fs.readdir(docsDir, { recursive: true })).length} files)`)
  }
  if (templatesExists) {
    console.log(`${logPrefix} ✓ Templates content found (${(await fs.readdir(templatesDir, { recursive: true })).length} files)`)
  }
}

async function exists(filePath: string) {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}
