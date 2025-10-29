import { useMetadata } from "vike-metadata-solid"
import getTitle from "@/utils/get-title"

export default function Page() {
  useMetadata({
    title: getTitle("Getting Started"),
  })

  return (
    <div class="max-w-4xl mx-auto p-6">
      <h1 class="text-3xl font-bold mb-6">Getting Started with EmailMaker</h1>

      <h2 class="text-2xl font-semibold mb-4">Installation</h2>
      <p class="mb-4">
        Install EmailMaker CLI globally:
      </p>
      <pre class="bg-gray-100 p-4 rounded mb-4">
        <code>npm install -g emailmaker</code>
      </pre>
      <p class="mb-4">
        Or using bun:
      </p>
      <pre class="bg-gray-100 p-4 rounded mb-4">
        <code>bun add -g emailmaker</code>
      </pre>

      <h2 class="text-2xl font-semibold mb-4">Basic Usage</h2>
      <p class="mb-4">
        Start the development server with:
      </p>
      <pre class="bg-gray-100 p-4 rounded mb-4">
        <code>emailmaker dev</code>
      </pre>

      <p class="mb-4">
        This command:
      </p>
      <ul class="list-disc list-inside mb-4 space-y-2">
        <li>Starts a local server at <code>http://localhost:3333</code></li>
        <li>Loads email templates from the <code>./emails</code> directory</li>
        <li>Provides hot reload for instant preview</li>
        <li>Opens a web interface for testing templates</li>
      </ul>

      <h2 class="text-2xl font-semibold mb-4">Custom Directory</h2>
      <p class="mb-4">
        Use the <code>--dir</code> flag to specify a custom directory for your email templates:
      </p>
      <pre class="bg-gray-100 p-4 rounded mb-4">
        <code>emailmaker dev --dir myemails</code>
      </pre>

      <p class="mb-4">
        If not specified, it defaults to <code>./emails</code>.
      </p>

      <h2 class="text-2xl font-semibold mb-4">Project Structure</h2>
      <p class="mb-4">
        Create an <code>emails</code> directory in your project root and add your template files:
      </p>
      <pre class="bg-gray-100 p-4 rounded mb-4">
        <code>emails/
  welcome.ts
  otp.ts
  footer.ts</code>
      </pre>

      <p class="mb-4">
        Each file should export a default function that returns an HTML string.
      </p>

      <div class="bg-blue-50 p-4 rounded mb-4">
        <p class="text-blue-800">
          <strong>Next:</strong> Learn how to <a href="/docs/how-to-use" class="underline">write email templates</a>.
        </p>
      </div>
    </div>
  )
}