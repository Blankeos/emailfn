#!/usr/bin/env node
import path from "node:path"
import { Project, SyntaxKind, type Type } from "ts-morph"

const filePath = process.argv[2]
if (!filePath) {
  console.error("Usage: bun run scripts/sample.ts <file.ts>")
  process.exit(1)
}

const project = new Project({
  compilerOptions: {
    strict: true,
    esModuleInterop: true,
  },
})

const sourceFile = project.addSourceFileAtPath(path.resolve(filePath))

const defaultExport = sourceFile.getDefaultExportSymbol()
if (!defaultExport) {
  console.error("No default export found.")
  process.exit(1)
}

const funcDecl = defaultExport
  .getDeclarations()
  .find((d) => d.isKind(SyntaxKind.FunctionDeclaration))

if (!funcDecl) {
  console.error("Default export is not a function.")
  process.exit(1)
}

const func = funcDecl.asKindOrThrow(SyntaxKind.FunctionDeclaration)
const params = func.getParameters()
if (params.length === 0) {
  console.error("Function has no parameters.")
  process.exit(1)
}

const firstParam = params[0]
const type = firstParam.getType()

/**
 * Detect if type is a primitive or built-in
 */
function isPrimitiveOrBuiltin(t: Type) {
  const text = t.getText()
  return (
    ["string", "number", "boolean", "any", "unknown", "void", "null", "undefined"].includes(text) ||
    text.endsWith("[]")
  )
}

/**
 * Explore object structure without exploding built-in methods
 */
function exploreType(t: Type): any {
  const text = t.getText()

  // If it's a primitive or array type
  if (isPrimitiveOrBuiltin(t)) return text

  // Handle union types (e.g., string | number)
  if (t.isUnion()) {
    return t.getUnionTypes().map((ut) => exploreType(ut))
  }

  // Handle array types
  if (t.isArray()) {
    const elemType = t.getArrayElementTypeOrThrow()
    return [exploreType(elemType)]
  }

  const props = t.getProperties()
  if (props.length === 0) {
    // Fallback for anonymous object or interface
    return text
  }

  const result: Record<string, any> = {}
  for (const prop of props) {
    const name = prop.getName()
    const declarations = prop.getDeclarations()
    if (declarations.length === 0) continue

    const decl = declarations[0]
    const kindName = decl.getKindName()

    // Filter only real properties (skip functions, methods, prototypes)
    if (kindName.endsWith("PropertySignature") || kindName.endsWith("PropertyDeclaration")) {
      const propType = prop.getTypeAtLocation(firstParam)
      result[name] = exploreType(propType)
    }
  }

  return result
}

const result = exploreType(type)
console.log(JSON.stringify(result, null, 2))
