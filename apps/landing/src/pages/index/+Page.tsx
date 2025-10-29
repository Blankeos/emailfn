import { honoClient } from "@/lib/hono-client"
import getTitle from "@/utils/get-title"
import { createResource } from "solid-js"
import { useMetadata } from "vike-metadata-solid"

export default function Page() {
  useMetadata({
    title: getTitle("Home"),
  })

  const [data] = createResource(async () => {
    const res = await honoClient.todos.$get()
    return res.json()
  })

  return (
    <>
      <div class="max-w-4xl mx-auto p-6">
        <h1 class="text-4xl font-bold mb-6">EmailMaker</h1>
        <p class="text-xl mb-6">
          Develop and test simple email templates. Pure HTML works everywhere—no frameworks, no fuss.
        </p>

        <div class="bg-blue-50 p-6 rounded-lg mb-8">
          <h2 class="text-2xl font-semibold mb-4">Get Started</h2>
          <pre class="bg-gray-100 p-4 rounded mb-4">
            <code>npm install -g emailmaker</code>
          </pre>
          <pre class="bg-gray-100 p-4 rounded mb-4">
            <code>emailmaker dev</code>
          </pre>
          <p>Starts development server at <code>http://localhost:3333</code></p>
        </div>

        <div class="grid md:grid-cols-3 gap-6 mb-8">
          <div class="border rounded-lg p-4">
            <h3 class="text-lg font-semibold mb-2">Pure HTML + JS Functions</h3>
            <p>Use in React, Solid, Svelte, Vue, or vanilla HTML—no lock-in.</p>
          </div>
          <div class="border rounded-lg p-4">
            <h3 class="text-lg font-semibold mb-2">Live Preview</h3>
            <p>See changes instantly as you edit, no manual refresh needed.</p>
          </div>
          <div class="border rounded-lg p-4">
            <h3 class="text-lg font-semibold mb-2">Minimal Single Binary</h3>
            <p>One portable executable—no extra dependencies to install. Only runs in dev.</p>
          </div>
        </div>

        <div class="text-center">
          <a href="/docs" class="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 mr-4">
            Read the Docs
          </a>
          <a href="/templates" class="bg-green-600 text-white px-6 py-3 rounded-lg hover:bg-green-700">
            View Templates
          </a>
        </div>
      </div>
    </>
  )
}
