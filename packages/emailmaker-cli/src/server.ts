import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import chokidar from "chokidar";
import { readdirSync, statSync, readFileSync } from "fs";
import { join, extname } from "path";
import { loadModule, invalidateCache } from "./utils/moduleCache";

const clients = new Set<WebSocket>();

export function startServer(dir: string, port: number) {
  const watcher = chokidar.watch(dir, {
    ignored: /(^|[\/\\])\../,
    persistent: true,
  });

  watcher.on("change", (path) => {
    console.log(`File changed: ${path}`);
    invalidateCache();
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send("reload");
      }
    });
  });

  const server = createServer(async (req, res) => {
  const url = new URL(req.url!, `http://${req.headers.host}`);

  // Serve static files from public directory
  if (url.pathname === "/" || url.pathname === "/index.html") {
  try {
    const indexPath = join(__dirname, "../public/index.html");
      const html = readFileSync(indexPath, "utf-8");
        const emails = getEmailFiles(dir);
      const emailsJson = JSON.stringify(emails);
    const processedHtml = html.replace(
      '<script src="/app.js"></script>',
    `<script>
      window.emails = ${emailsJson};
    window.port = ${port};
  </script>
  <script src="/app.js"></script>`
  );
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end(processedHtml);
  } catch (e) {
  res.writeHead(404);
    res.end("Index file not found");
  }
  return;
  }

  // Serve app.js
    if (url.pathname === "/app.js") {
    try {
    const appJsPath = join(__dirname, "../public/app.js");
  const appJs = readFileSync(appJsPath, "utf-8");
  res.writeHead(200, { "Content-Type": "application/javascript" });
  res.end(appJs);
  } catch (e) {
    res.writeHead(404);
  res.end("App.js not found");
  }
  return;
  }

    // Serve controls for email templates
    if (url.pathname.startsWith("/emails/") && url.pathname.endsWith('.controls.json')) {
      const filename = url.pathname.slice(8).replace('.controls.json', '');
      try {
        const emailPath = findEmailFile(dir, filename);
        if (!emailPath) {
          res.writeHead(404);
          res.end("Template not found");
          return;
        }
        const mod = await loadModule(emailPath);
        const controls = mod.controls || {};
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(controls));
      } catch (e) {
        res.writeHead(500);
        res.end(`Error: ${e}`);
      }
      return;
    }

    // Serve raw email source files for parsing controls
    if (url.pathname.startsWith("/emails/") && (url.pathname.endsWith('.ts') || url.pathname.endsWith('.js'))) {
      const filename = url.pathname.slice(8); // Remove /emails/ prefix
      try {
        const emailPath = findEmailFile(dir, filename.replace(/\.(ts|js)$/, ''));
        if (!emailPath) {
          res.writeHead(404);
          res.end("Template not found");
          return;
        }
        const content = readFileSync(emailPath, 'utf-8');
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end(content);
      } catch (e) {
        res.writeHead(500);
        res.end(`Error: ${e}`);
      }
      return;
    }

    if (url.pathname.startsWith("/emails/")) {
    const filename = url.pathname.slice(8).replace(/\.html$/, "");
    try {
    const emailPath = findEmailFile(dir, filename);
    if (!emailPath) {
    res.writeHead(404);
    res.end("Template not found");
    return;
    }
    const mod = await loadModule(emailPath);

    // Parse query parameters
    const params: Record<string, any> = {};
      for (const [key, value] of url.searchParams) {
      // Try to parse as JSON first, then as primitive
      try {
          params[key] = JSON.parse(value);
        } catch {
            // Convert string booleans and numbers
            if (value === 'true') params[key] = true;
            else if (value === 'false') params[key] = false;
            else if (!isNaN(Number(value))) params[key] = Number(value);
            else params[key] = value;
          }
        }

        const html = typeof mod.default === "function" ? await mod.default(params) : mod.default;
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
      } catch (e) {
        res.writeHead(500);
        res.end(`Error: ${e}`);
      }
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  });

  const wss = new WebSocketServer({ server });

  wss.on("connection", (ws) => {
    clients.add(ws);
    ws.on("close", () => clients.delete(ws));
  });

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}



function getEmailFiles(dir: string): string[] {
  const files: string[] = [];
  function scan(path: string) {
    const items = readdirSync(path);
    for (const item of items) {
      const fullPath = join(path, item);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        scan(fullPath);
      } else if (extname(item) === ".js" || extname(item) === ".ts") {
        files.push(item.replace(/\.(js|ts)$/, ""));
      }
    }
  }
  scan(dir);
  return files;
}

function findEmailFile(dir: string, filename: string): string | null {
  function scan(path: string): string | null {
    const items = readdirSync(path);
    for (const item of items) {
      const fullPath = join(path, item);
      const stat = statSync(fullPath);
      if (stat.isDirectory()) {
        const found = scan(fullPath);
        if (found) return found;
      } else if ((extname(item) === ".js" || extname(item) === ".ts") && item.replace(/\.(js|ts)$/, "") === filename) {
        return fullPath;
      }
    }
    return null;
  }
  return scan(dir);
}
