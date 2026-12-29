// Prueba el paquete ya instalado (no el código fuente) en la versión de Node
// que lo ejecuta. Sin dependencias: vitest no soporta Node 20.
const assert = require("node:assert/strict");
const http = require("node:http");

const PACKAGE = "@necta-ar/identidad-digital-sdk-backend";

async function check(sdk, baseUrl, state) {
  state.retryHits = 0;
  const client = new sdk.IdentityClient({ apiKey: "test-key", baseUrl });
  const { signal } = new AbortController();

  assert.equal((await client.ping()).status, "ok");
  assert.equal((await client.sessions.get("ok", { signal })).id, "1");
  assert.equal((await client.sessions.create({ operation: "identify" })).id, "1");

  await client.sessions.get("retry");
  assert.equal(state.retryHits, 2);

  await assert.rejects(client.sessions.get("missing"), sdk.IdentityNotFoundError);
  await assert.rejects(
    client.sessions.get("slow", { signal, timeoutMs: 200 }),
    sdk.IdentityTimeoutError,
  );
}

async function main() {
  const state = { retryHits: 0 };
  const server = http.createServer((req, res) => {
    if (req.url.endsWith("/slow")) return;
    if (req.url.endsWith("/missing")) res.statusCode = 404;
    if (req.url.endsWith("/retry") && ++state.retryHits === 1) {
      res.statusCode = 503;
    }
    res.end(JSON.stringify({ id: "1", status: "ok", timestamp: "now" }));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    await check(require(PACKAGE), baseUrl, state);
    await check(await import(PACKAGE), baseUrl, state);
    console.log(`${process.version}: require e import OK`);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

main().catch((error) => {
  console.error(process.version, error);
  process.exitCode = 1;
});
