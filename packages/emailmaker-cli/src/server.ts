import { createServer } from "http";
import { WebSocket, WebSocketServer } from "ws";

import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { extname, join, resolve } from "path";
import { loadModule } from "./utils/moduleCache";

const clients = new Set<WebSocket>();

export async function startServer(dir: string, port: number) {

  const server = createServer(async (req, res) => {
  const url = new URL(req.url!, `http://${req.headers.host}`);

  if (url.pathname.startsWith("/api/templates")) {
      const emails = getEmailFiles(dir);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(emails));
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

  const params = {};
  for (const [key, value] of url.searchParams) {
  try {
  params[key] = JSON.parse(value);
  } catch {
  if (value === 'true') {
    params[key] = true;
  } else if (value === 'false') {
    params[key] = false;
    } else if (!isNaN(Number(value))) {
        params[key] = Number(value);
            } else {
              params[key] = value;
            }
          }
        }

  const html = typeof mod.default === "function" ? await mod.default(params) : mod.default;
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end(html);
  } catch (e) {
  res.writeHead(500);
  res.end("Error: " + e);
  }
  return;
  }

  // Serve static files from dist
  const distPath = process.env.EMAILMAKER_DEV ? resolve(process.cwd(), "dist") : import.meta.dirname;
  let filePath = join(distPath, url.pathname === "/" ? "index.html" : url.pathname);
  if (!existsSync(filePath)) {
    filePath = join(distPath, "index.html");
  }
  if (existsSync(filePath)) {
    const content = readFileSync(filePath);
    let contentType = "text/html";
    if (filePath.endsWith(".js")) contentType = "application/javascript";
    res.writeHead(200, { "Content-Type": contentType });
    res.end(content);
  } else {
    res.writeHead(404);
    res.end("Not found");
  }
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
