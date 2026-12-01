const fs = require("fs")
const path = require("path")

/**
 * Le uma variavel de ambiente ou, na falta dela, do arquivo `.env` na raiz do
 * projeto (que nao e versionado). Scripts NUNCA devem ter credenciais fixas.
 */
function lerEnv(nome) {
  if (process.env[nome]) return process.env[nome].trim()

  const envPath = path.resolve(__dirname, "..", "..", ".env")
  if (!fs.existsSync(envPath)) return null

  const linha = fs
    .readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .find((l) => l.trim().startsWith(`${nome}=`))
  if (!linha) return null

  return linha.slice(linha.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")
}

module.exports = { lerEnv }
