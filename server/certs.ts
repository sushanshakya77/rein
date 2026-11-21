import { execFile } from "node:child_process"
import { existsSync, mkdirSync, readFileSync } from "node:fs"
import { hostname } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"

const run = promisify(execFile)
// the Mac app bundles its own mkcert, so a shared download needs no Homebrew; without -install it creates
// the CA quietly (no keychain prompt) and keeps using mkcert's default CA folder, so trusted phones stay trusted
const MKCERT = process.env.RM_MKCERT ?? "mkcert"

export const caFile = async () => join((await run(MKCERT, ["-CAROOT"])).stdout.trim(), "rootCA.pem")

// keyed by IP so a new DHCP lease gets a fresh cert instead of a name mismatch on the phone
export const ensureCert = async (dir: string, ip: string) => {
  mkdirSync(dir, { recursive: true })
  const cert = join(dir, `${ip}.pem`)
  const key = join(dir, `${ip}-key.pem`)
  if (!existsSync(cert)) await run(MKCERT, ["-cert-file", cert, "-key-file", key, ip, "localhost", hostname()])
  return { cert: readFileSync(cert), key: readFileSync(key) }
}
