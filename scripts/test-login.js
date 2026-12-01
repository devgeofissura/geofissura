const https = require("https")
const { lerEnv } = require("./lib/env")

/**
 * Teste de login contra o ambiente publicado.
 *
 * Credenciais vem de TEST_LOGIN_EMAIL / TEST_LOGIN_PASSWORD (ambiente ou .env)
 * e nunca ficam no codigo. Base opcional: TEST_LOGIN_BASE_URL.
 */
const BASE_URL = (lerEnv("TEST_LOGIN_BASE_URL") || "https://geofissura.com.br").replace(
  /\/$/,
  ""
)
const HOSTNAME = BASE_URL.replace(/^https?:\/\//, "")

function post(url, data, cookie) {
  return new Promise((resolve) => {
    const body = JSON.stringify(data)
    const opts = {
      method: "POST", hostname: HOSTNAME, path: url,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        ...(cookie ? { Cookie: cookie } : {}),
      },
    }
    const req = https.request(opts, (res) => {
      let b = ""
      res.on("data", c => b += c)
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: b }))
    })
    req.on("error", (e) => resolve({ error: e.message }))
    req.write(body)
    req.end()
  })
}

async function main() {
  const email = lerEnv("TEST_LOGIN_EMAIL")
  const password = lerEnv("TEST_LOGIN_PASSWORD")
  if (!email || !password) {
    console.error(
      "Defina TEST_LOGIN_EMAIL e TEST_LOGIN_PASSWORD (ambiente ou .env) para rodar este teste."
    )
    process.exit(1)
  }

  const csrfRes = await new Promise((resolve) => {
    https.get(`${BASE_URL}/api/auth/csrf`, (res) => {
      let b = ""
      res.on("data", c => b += c)
      res.on("end", () => {
        const cookie = (res.headers["set-cookie"] || []).join("; ")
        resolve({ token: JSON.parse(b).csrfToken, cookie })
      })
    })
  })

  const login = await post("/api/auth/callback/credentials", {
    email,
    password,
    csrfToken: csrfRes.token,
  }, csrfRes.cookie)

  console.log("Status:", login.status)
  console.log("Location:", login.headers?.location)
}
main()
