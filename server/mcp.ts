import { randomBytes } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import express from "express"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js"
import { PORTS } from "shared"
import { toZod, type Args, type ReinTool } from "./tools.ts"

// other apps on this Mac can reach localhost too, so a coding agent must present this token
const loadToken = (file: string) => {
  if (existsSync(file)) return readFileSync(file, "utf8").trim()
  const token = randomBytes(24).toString("base64url")
  writeFileSync(file, token, { mode: 0o600 })
  return token
}

const buildServer = (tools: ReinTool[]) => {
  const server = new McpServer({ name: "rein", version: "1.0.0" })
  for (const tool of tools) {
    server.registerTool(tool.name, { description: tool.description, inputSchema: toZod(tool.params).shape }, async (args) => {
      const { text, image } = await tool.run(args as Args)
      const content = [{ type: "text" as const, text }]
      return { content: image ? [...content, { type: "image" as const, data: image, mimeType: "image/jpeg" }] : content }
    })
  }
  return server
}

// the buyer's own Claude Code or Codex uses Rein's tools through this; those agents ask their user before each call
export const startMcp = (tools: ReinTool[], tokenFile: string) => {
  const token = loadToken(tokenFile)
  const hosts = [`127.0.0.1:${PORTS.mcp}`, `localhost:${PORTS.mcp}`]
  const app = express()
  app.use((req, res, next) => (req.headers.authorization === `Bearer ${token}` ? next() : res.status(401).json({ error: "Missing or wrong Rein token" })))
  app.use(express.json({ limit: "1mb" }))
  app.post("/mcp", async (req, res) => {
    // stateless: a fresh server per request, so there are no sessions to keep
    const server = buildServer(tools)
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableDnsRebindingProtection: true, allowedHosts: hosts })
    res.on("close", () => {
      transport.close()
      server.close()
    })
    await server.connect(transport)
    await transport.handleRequest(req, res, req.body)
  })
  app.listen(PORTS.mcp, "127.0.0.1")
  return { url: `http://127.0.0.1:${PORTS.mcp}/mcp`, token }
}
