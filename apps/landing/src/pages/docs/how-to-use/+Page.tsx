import { useMetadata } from "vike-metadata-solid"
import getTitle from "@/utils/get-title"

export default function Page() {
  useMetadata({
    title: getTitle("How to Use"),
  })

  return (
    <div class="max-w-4xl mx-auto p-6">
      <h1 class="text-3xl font-bold mb-6">How to Use EmailMaker</h1>

      <h2 class="text-2xl font-semibold mb-4">Writing Email Templates</h2>
      <p class="mb-4">
        Email templates are written as TypeScript or JavaScript functions that return HTML strings.
        Each template file should export a default function.
      </p>

      <h3 class="text-xl font-semibold mb-2">Basic Template</h3>
      <pre class="bg-gray-100 p-4 rounded mb-4 overflow-x-auto">
        <code>{`// emails/welcome.ts
export default function welcome(name: string): string {
  return \`
    <html>
      <body>
        <h1>Welcome, \${name}!</h1>
        <p>Thank you for joining us.</p>
      </body>
    </html>
  \`;
}`}</code>
      </pre>

      <h3 class="text-xl font-semibold mb-2">Async Templates</h3>
      <pre class="bg-gray-100 p-4 rounded mb-4 overflow-x-auto">
        <code>{`// emails/newsletter.ts
export default async function newsletter(userId: string): Promise<string> {
  const user = await fetchUser(userId);
  return \`
    <html>
      <body>
        <h1>Newsletter for \${user.name}</h1>
        <p>Latest updates...</p>
      </body>
    </html>
  \`;
}`}</code>
      </pre>

      <h2 class="text-2xl font-semibold mb-4">Storyboard Experience</h2>
      <p class="mb-4">
        EmailMaker provides a storyboard-like experience for developing and testing your templates.
        The web interface allows you to:
      </p>
      <ul class="list-disc list-inside mb-4 space-y-2">
        <li>Preview templates with different inputs</li>
        <li>Test responsive design</li>
        <li>Iterate quickly with hot reload</li>
        <li>View templates in email clients</li>
      </ul>

      <h2 class="text-2xl font-semibold mb-4">Optional Schema Export</h2>
      <p class="mb-4">
        For enhanced development experience, you can export a schema that describes your function's signature.
        This helps EmailMaker provide better type checking and input forms in the web interface.
      </p>

      <h3 class="text-xl font-semibold mb-2">Schema Example</h3>
      <pre class="bg-gray-100 p-4 rounded mb-4 overflow-x-auto">
        <code>{`// emails/otp.ts
export interface OTPSchema {
  email: string;
  code: string;
  expiresIn: number;
}

export default function otp({ email, code, expiresIn }: OTPSchema): string {
  return \`
    <html>
      <body>
        <h1>Your OTP Code</h1>
        <p>Hello,</p>
        <p>Your verification code is: <strong>\${code}</strong></p>
        <p>This code expires in \${expiresIn} minutes.</p>
        <p>Sent to: \${email}</p>
      </body>
    </html>
  \`;
}

// Optional: Export the schema for better DX
export const schema: OTPSchema = {
  email: "user@example.com",
  code: "123456",
  expiresIn: 10
};`}</code>
      </pre>

      <p class="mb-4">
        The schema export provides default values and type information for the web interface to generate input forms automatically.
      </p>

      <h2 class="text-2xl font-semibold mb-4">Best Practices</h2>
      <ul class="list-disc list-inside mb-4 space-y-2">
        <li>Use semantic HTML for better email client compatibility</li>
        <li>Include inline CSS as many email clients strip stylesheets</li>
        <li>Test templates across different email clients</li>
        <li>Use absolute URLs for images and links</li>
        <li>Keep templates simple and focused</li>
      </ul>

      <div class="bg-blue-50 p-4 rounded mb-4">
        <p class="text-blue-800">
          <strong>Tip:</strong> Check out our <a href="/templates" class="underline">template library</a> for copy-pasteable examples.
        </p>
      </div>
    </div>
  )
}