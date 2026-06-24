/**
 * @default "Friend"
 */
export type WelcomeEmailProps = {
  /** @default "Friend" */
  firstName: string
}

export default function (params: WelcomeEmailProps) {
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Welcome</title>
</head>
<body>
  <h1>Welcome, ${params.firstName}!</h1>
</body>
</html>
`
}
