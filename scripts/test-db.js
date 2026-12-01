const postgres = require("postgres")
const { lerEnv } = require("./lib/env")

/**
 * Teste de conectividade com o banco.
 *
 * A credencial vem de DATABASE_URL (ambiente ou .env) e nunca fica no codigo.
 */
async function test() {
  const url = lerEnv("DATABASE_URL")
  if (!url) {
    console.error(
      "DATABASE_URL nao definida. Configure a variavel de ambiente ou o arquivo .env."
    )
    process.exit(1)
  }

  console.log("Connecting with:", url.replace(/:[^:@]+@/, ":****@"))
  const sql = postgres(url, { prepare: false })
  const r = await sql.unsafe("SELECT current_user")
  console.log(r)
  await sql.end()
}

test().catch((err) => {
  console.error("Error:", err.message)
  process.exit(1)
})
