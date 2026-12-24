import {
  type ArrowFunction,
  type FunctionDeclaration,
  type FunctionExpression,
  Node,
  type SourceFile,
  SyntaxKind,
} from "ts-morph"

export type RenderFunction = FunctionDeclaration | ArrowFunction | FunctionExpression

/** The function a template exports as its default, when it is written in the same file. */
export function findRenderFunction(sourceFile: SourceFile): RenderFunction | undefined {
  const declared = sourceFile.getFunctions().find((fn) => fn.isDefaultExport())
  if (declared) return declared

  const exported =
    sourceFile.getExportAssignment((assignment) => !assignment.isExportEquals())?.getExpression() ??
    commonJsExport(sourceFile)
  if (Node.isIdentifier(exported)) {
    const name = exported.getText()
    const value = sourceFile.getVariableDeclaration(name)?.getInitializer()
    return sourceFile.getFunction(name) ?? (isInlineFunction(value) ? value : undefined)
  }
  return isInlineFunction(exported) ? exported : undefined
}

/** The value in `module.exports = …` or `exports.default = …`. */
function commonJsExport(sourceFile: SourceFile) {
  for (const statement of sourceFile.getStatements()) {
    const assignment = statement
      .asKind(SyntaxKind.ExpressionStatement)
      ?.getExpression()
      .asKind(SyntaxKind.BinaryExpression)
    if (
      /^(?:module\.exports|(?:module\.)?exports\.default)$/.test(
        assignment?.getLeft().getText() ?? ""
      )
    ) {
      return assignment?.getRight()
    }
  }
}

function isInlineFunction(node: Node | undefined): node is ArrowFunction | FunctionExpression {
  return Node.isArrowFunction(node) || Node.isFunctionExpression(node)
}
