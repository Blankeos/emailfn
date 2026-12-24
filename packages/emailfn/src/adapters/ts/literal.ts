import { Node, Project, SyntaxKind } from "ts-morph"

const project = new Project({ useInMemoryFileSystem: true })

/**
 * Read the list written after `@example` or `@default` without running it. JSON works, and so does
 * the way it would be typed in code: bare keys, single quotes, trailing commas, a code fence.
 */
export function parseListLiteral(raw: string): unknown[] | undefined {
  const text = raw.trim().replace(/^```\w*\s*([\s\S]*?)\s*```$/, "$1")
  const value = text.startsWith("[") ? parseLiteral(text) : undefined
  return Array.isArray(value) ? value : undefined
}

/** The value of a plain literal, list or object written in code. Undefined for anything else. */
export function parseLiteral(text: string): unknown {
  const file = project.createSourceFile("__emailfn_literal__.ts", `(${text})`, { overwrite: true })
  const expression = file
    .getStatements()[0]
    ?.asKind(SyntaxKind.ExpressionStatement)
    ?.getExpression()
    .asKind(SyntaxKind.ParenthesizedExpression)
    ?.getExpression()
  try {
    return expression && evaluate(expression)
  } catch {
    return undefined
  }
}

function evaluate(node: Node): unknown {
  if (Node.isStringLiteral(node) || Node.isNoSubstitutionTemplateLiteral(node)) {
    return node.getLiteralValue()
  }
  if (Node.isNumericLiteral(node)) return node.getLiteralValue()
  if (Node.isTrueLiteral(node)) return true
  if (Node.isFalseLiteral(node)) return false
  if (Node.isNullLiteral(node)) return null
  if (Node.isPrefixUnaryExpression(node) && node.getOperatorToken() === SyntaxKind.MinusToken) {
    return -Number(evaluate(node.getOperand()))
  }
  if (Node.isArrayLiteralExpression(node)) return node.getElements().map(evaluate)
  if (Node.isObjectLiteralExpression(node)) {
    return Object.fromEntries(
      node.getProperties().map((property) => {
        if (!Node.isPropertyAssignment(property)) throw new Error("Not a plain value")
        const key = property.getNameNode()
        const name = Node.isStringLiteral(key) ? key.getLiteralValue() : key.getText()
        return [name, evaluate(property.getInitializerOrThrow())]
      })
    )
  }
  throw new Error("Not a plain value")
}
