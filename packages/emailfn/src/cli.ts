#!/usr/bin/env bun

import { existsSync } from "node:fs"
import { relative, resolve } from "node:path"
import commander from "commander"
import { version } from "../package.json"
import { adapterNames, detectAdapters, getAdapter } from "./adapters/index"
import { checkTemplates } from "./core/check"
import { describeError } from "./core/errors"
import { getEmailFiles } from "./core/fileTree"
import { CHECK_HELP, DEV_HELP, GUIDE, INIT_HELP, RENDER_HELP } from "./core/help"
import { openBrowser } from "./core/openBrowser"
import { renderTemplate } from "./core/render"
import { createTemplateFromStarter, starterForName, TemplateCreateError } from "./core/templates"
import { startServer } from "./server"
import type { EmailAdapter } from "./types"

const { Command, InvalidOptionArgumentError, Option } = commander
const DEFAULT_DIR = "./src/emails"

function parsePort(value: string) {
  const port = Number(value)

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new InvalidOptionArgumentError("port must be an integer between 1 and 65535")
  }

  return port
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function resolveAdapter(dir: string, name?: string) {
  if (name) return getAdapter(name)
  const found = detectAdapters(dir)
  const adapter = found.length === 1 ? found[0] : getAdapter("ts")
  if (found.length > 1) {
    console.error(
      `Found templates in several languages (${found.map((item) => item.name).join(", ")}). Using ${adapter.name}; pick another with --adapter.`
    )
  }
  return adapter
}

/** Say so when `welcome.js` is hidden by `welcome.ts`. Only one of them can be "welcome". */
function warnAboutIgnoredFiles(dir: string, adapter: EmailAdapter) {
  if (adapter.name !== "ts") return
  getEmailFiles(dir, adapter.extensions, undefined, (file, winner) => {
    console.error(`Ignoring ${file}, because ${winner} has the same name.`)
  })
}

function missingDirHint(dir: string) {
  return `Run "emailfn init${dirFlag(dir)}" to create it with a starter template, or point --dir at your templates.`
}

function dirFlag(dir: string) {
  return dir === DEFAULT_DIR ? "" : ` --dir ${dir}`
}

/** Templates may log while rendering. Keep that off stdout, which carries the result. */
async function withLogsOnStderr<T>(run: () => Promise<T>) {
  const { log, info, debug } = console
  console.log = console.info = console.debug = console.error
  try {
    return await run()
  } finally {
    Object.assign(console, { log, info, debug })
  }
}

function parseProps(value: string): Record<string, unknown> {
  let props: unknown
  try {
    props = JSON.parse(value)
  } catch {
    // Reported below.
  }
  if (typeof props !== "object" || props === null || Array.isArray(props)) {
    throw new InvalidOptionArgumentError(`props must be a JSON object, like '{"name":"Ada"}'.`)
  }
  return props as Record<string, unknown>
}

const program = new Command()

/** Extra arguments are errors, so `emailfn check ./emails` can't pass by checking another folder. */
function addCommand(nameAndArgs: string) {
  return program
    .command(nameAndArgs)
    .allowExcessArguments(false)
    .helpOption("-h, --help", "Show help")
}

program
  .name("emailfn")
  .description("Preview and check emails written as functions that return HTML")
  .usage("<command> [options]")
  .version(version, "-V, --version", "Print version")
  .helpOption("-h, --help", "Show help")
  .addHelpCommand("help [command]", "Show a command's options")
  .configureOutput({
    outputError: (message, write) => {
      const command = program.commands.find((item) => item.name() === process.argv[2])
      write(command ? `${message.trimEnd()}\nSee "emailfn ${command.name()} --help".\n` : message)
    },
  })
  .addHelpText("after", GUIDE)

addCommand("init [name]")
  .description("Create a starter template")
  .option("-d, --dir <dir>", "Directory for your email templates", DEFAULT_DIR)
  .addOption(
    new Option("-a, --adapter <adapter>", "Template language").choices(adapterNames).default("ts")
  )
  .addHelpText("after", INIT_HELP)
  .action((name: string | undefined, options: { dir: string; adapter: string }) => {
    try {
      const adapter = getAdapter(options.adapter)
      const wanted = name ?? "welcome"
      const { path, template } = createTemplateFromStarter(
        resolve(options.dir),
        options.adapter === "js" ? `${wanted.replace(/\.m?js$/, "")}.js` : wanted,
        starterForName(adapter, wanted),
        adapter
      )
      const flag = dirFlag(options.dir)
      const shown = relative(process.cwd(), path)
      console.log(
        [
          `Created ${shown.startsWith("..") ? path : shown}`,
          `Preview it with: emailfn dev${flag} --open`,
          `Without a browser: emailfn check${flag}, emailfn render ${template}${flag}`,
        ].join("\n")
      )
    } catch (error) {
      if (error instanceof TemplateCreateError) {
        const hint =
          error.code === "TEMPLATE_EXISTS"
            ? "Edit that file, or give the new one a name: emailfn init <name>"
            : 'For a folder, use --dir. See "emailfn init --help".'
        fail(`${error.message}\n${hint}`)
      }
      throw error
    }
  })

addCommand("dev")
  .description("Live preview; runs until stopped")
  .option("-d, --dir <dir>", "Directory containing email templates", DEFAULT_DIR)
  .option("-p, --port <port>", "Port for the preview server", parsePort, 3333)
  .addOption(
    new Option(
      "-a, --adapter <adapter>",
      "Template adapter to use. Auto-detected when omitted."
    ).choices(adapterNames)
  )
  .option("-o, --open", "Open the preview URL in your default browser")
  .addHelpText("after", DEV_HELP)
  .action(async (options: { dir: string; port: number; adapter?: string; open?: boolean }) => {
    const dir = resolve(options.dir)

    if (!existsSync(dir)) {
      fail(`Directory does not exist: ${dir}\n${missingDirHint(options.dir)}`)
    }

    const adapter = resolveAdapter(dir, options.adapter)
    warnAboutIgnoredFiles(dir, adapter)
    process.env.EMAILFN_DEV = "true"

    try {
      const running = await startServer(dir, options.port, adapter)
      if (options.open) {
        const url = `http://localhost:${running.port}`
        if (!openBrowser(url)) {
          console.warn(`Could not open a browser automatically. Open ${url} manually.`)
        }
      }
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code
      if (code === "EADDRINUSE") {
        fail(
          `Port ${options.port} is already in use.\nTry a different port with --port ${options.port + 1}.`
        )
      }
      throw error
    }
  })

addCommand("check")
  .description("Render every template; exit 1 on failure")
  .option("-d, --dir <dir>", "Directory containing email templates", DEFAULT_DIR)
  .addOption(
    new Option(
      "-a, --adapter <adapter>",
      "Template adapter to use. Auto-detected when omitted."
    ).choices(adapterNames)
  )
  .option("--json", "Print the report as JSON")
  .addHelpText("after", CHECK_HELP)
  .action(async (options: { dir: string; adapter?: string; json?: boolean }) => {
    const dir = resolve(options.dir)

    if (!existsSync(dir)) {
      const message = `Directory does not exist: ${dir}`
      if (options.json) {
        console.log(
          JSON.stringify(
            {
              ok: false,
              dir,
              adapter: options.adapter ?? "ts",
              error: `${message}. ${missingDirHint(options.dir)}`,
              templates: [],
              summary: { total: 0, passed: 0, failed: 0 },
            },
            null,
            2
          )
        )
        process.exitCode = 1
        return
      }
      fail(`${message}\n${missingDirHint(options.dir)}`)
    }

    const adapter = resolveAdapter(dir, options.adapter)
    warnAboutIgnoredFiles(dir, adapter)
    const report = await withLogsOnStderr(() => checkTemplates(dir, adapter))

    if (options.json) {
      console.log(JSON.stringify(report, null, 2))
    } else if (report.summary.total === 0) {
      console.log(
        `No templates found in ${dir} (adapter: ${adapter.name}).\nRun "emailfn init${dirFlag(options.dir)}" to create one.`
      )
    } else {
      for (const result of report.templates) {
        if (result.ok) {
          console.log(`✓ ${result.template}`)
        } else {
          const location = result.location ? ` (${result.location})` : ""
          console.log(`✗ ${result.template}  ${result.error}${location}`)
        }
      }
      console.log("")
      console.log(
        `${report.summary.passed} passed, ${report.summary.failed} failed (${report.summary.total} ${report.summary.total === 1 ? "template" : "templates"}, adapter: ${adapter.name})`
      )
    }

    if (!report.ok) process.exitCode = 1
  })

type RenderOptions = {
  dir: string
  adapter?: string
  props?: Record<string, unknown>
  subject?: boolean
  text?: boolean
  json?: boolean
}

addCommand("render <template>")
  .description("Print one email's HTML")
  .option("-d, --dir <dir>", "Directory containing email templates", DEFAULT_DIR)
  .addOption(
    new Option(
      "-a, --adapter <adapter>",
      "Template adapter to use. Auto-detected when omitted."
    ).choices(adapterNames)
  )
  .option("--props <json>", "Values for the template, as a JSON object", parseProps)
  .option("--subject", "Print the subject instead (ts, js, blood)")
  .option("--text", "Print the plain text instead (ts, js, blood)")
  .option("--json", "Print everything as JSON")
  .addHelpText("after", RENDER_HELP)
  .action(async (template: string, options: RenderOptions) => {
    const dir = resolve(options.dir)
    const failRender = (message: string) => {
      if (options.json)
        console.log(JSON.stringify({ ok: false, template, error: message }, null, 2))
      else console.error(message)
      process.exitCode = 1
    }

    if (!existsSync(dir)) {
      return failRender(`Directory does not exist: ${dir}\n${missingDirHint(options.dir)}`)
    }

    const adapter = resolveAdapter(dir, options.adapter)
    warnAboutIgnoredFiles(dir, adapter)

    try {
      const { errors, unknownProps, ...email } = await withLogsOnStderr(() =>
        renderTemplate(dir, adapter, template, options.props)
      )
      if (unknownProps.length > 0) {
        console.error(`${email.template} does not declare these props: ${unknownProps.join(", ")}`)
      }
      const failed = Object.entries(errors ?? {}).map(
        ([part, error]) => `${part} failed: ${describeError(error, dir)}`
      )
      if (options.json) {
        const error = failed.length > 0 ? { error: failed.join("\n") } : {}
        console.log(JSON.stringify({ ok: failed.length === 0, ...email, ...error }, null, 2))
        if (failed.length > 0) process.exitCode = 1
        return
      }

      const part = options.subject ? "subject" : options.text ? "text" : "html"
      if (email[part] !== undefined) console.log(email[part])
      else if (!errors || !(part in errors)) {
        return failRender(
          adapter.name === "ts" || adapter.name === "blood"
            ? `${email.template} has no ${part}. Export "${part}" from the template to add one.`
            : `${email.template} has no ${part}. Only TypeScript, JavaScript and Blood templates can have one.`
        )
      }
      if (failed.length > 0) failRender(failed.join("\n"))
    } catch (error) {
      failRender(describeError(error, dir))
    }
  })

if (process.argv.length <= 2) {
  program.help()
}

await program.parseAsync(process.argv)
