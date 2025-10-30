import getTitle from "@/utils/get-title"
import { useMetadata } from "vike-metadata-solid"
import { usePageContext } from "vike-solid/usePageContext"
import { docs } from "../../../.velite"

export default function Page() {
  const pageContext = usePageContext()
  const slug = pageContext.routeParams["*"] || ""
  const doc = docs.find((d) => d.slugAsParams === slug)

  if (doc) {
    useMetadata({
      title: getTitle(doc.title),
    })

    // Render the doc content
    const module = eval(`(${doc.content})`)
    const Content = module.default

    return (
      <div class="max-w-4xl mx-auto p-6">
        <Content />
      </div>
    )
  } else {
    // Render the index page
    useMetadata({
      title: getTitle("Documentation"),
    })

    return (
      <div class="max-w-4xl">
        <h1 class="text-3xl font-bold mb-6 text-gray-900 dark:text-gray-100">
          EmailMaker Documentation
        </h1>

        <p class="text-lg mb-4 text-gray-700 dark:text-gray-300">
          EmailMaker is a powerful CLI tool for developing and testing email templates using
          TypeScript/JavaScript functions.
        </p>

        <h2 class="text-2xl font-semibold mb-4 text-gray-900 dark:text-gray-100">Overview</h2>
        <p class="mb-4 text-gray-700 dark:text-gray-300">
          EmailMaker provides a local development server with hot reload and a web interface for
          previewing your email templates. Templates are written as simple functions that return
          HTML strings.
        </p>

        <h2 class="text-2xl font-semibold mb-4 text-gray-900 dark:text-gray-100">Key Features</h2>
        <ul class="list-disc list-inside mb-4 space-y-2 text-gray-700 dark:text-gray-300">
          <li>Hot reload for instant preview</li>
          <li>Web-based interface with Solid.js</li>
          <li>TypeScript/JavaScript support</li>
          <li>Storyboard-like experience for template development</li>
          <li>Registry of copy-pasteable templates</li>
        </ul>

        <h2 class="text-2xl font-semibold mb-4 text-gray-900 dark:text-gray-100">Quick Start</h2>
        <p class="mb-4 text-gray-700 dark:text-gray-300">Get started with the main command:</p>
        <pre class="bg-gray-100 dark:bg-gray-800 p-4 rounded mb-4 text-gray-900 dark:text-gray-100">
          <code>emailmaker dev</code>
        </pre>

        <p class="mb-4 text-gray-700 dark:text-gray-300">
          This starts the development server at <code>localhost:3333</code> with templates loaded
          from the <code>./emails</code> directory.
        </p>

        <h2 class="text-2xl font-semibold mb-4 text-gray-900 dark:text-gray-100">Navigation</h2>
        <ul class="space-y-2 text-gray-700 dark:text-gray-300">
          {docs.map((doc) => (
            <li key={doc.slug}>
              <a
                href={`/docs/${doc.slugAsParams}`}
                class="text-blue-600 dark:text-blue-400 hover:underline"
              >
                {doc.title}
              </a>
            </li>
          ))}
        </ul>
      </div>
    )
  }
}
