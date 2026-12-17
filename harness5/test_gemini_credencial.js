"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const dir = fs.existsSync(path.join(__dirname, "providers")) ? __dirname : path.join(__dirname, "..");
process.env.GEMINI_KEY = "CREDENCIAL_FICTICIA_DE_PRUEBA";
process.env.GEMINI_MODEL = "modelo-texto";
process.env.GEMINI_MODEL_IMAGEN = "modelo-imagen";
const g = require(path.join(dir, "providers/gemini"));
const llamadas = [];
globalThis.fetch = async (url, opts) => {
  llamadas.push({ url: new URL(url), opts });
  const esImagen = url.includes("modelo-imagen");
  const parts = esImagen ? [{ inlineData: { mimeType: "image/png", data: "aW1hZ2Vu" } }] : [{ text: "Respuesta de prueba" }];
  return new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
};
async function main() {
  assert.equal((await g.llamar("Mensaje sintético de prueba", 128)).texto, "Respuesta de prueba");
  assert.equal((await g.generarImagen("Una imagen ficticia")).ok, true);
  assert.equal(llamadas.length, 2);
  for (const { url, opts } of llamadas) {
    assert.equal(url.hostname, "generativelanguage.googleapis.com");
    assert.equal(url.search, "");
    assert.equal(opts.headers["x-goog-api-key"], process.env.GEMINI_KEY);
    assert.equal(opts.redirect, "error");
  }
  console.log("PASS Gemini envía la clave en encabezado, no en la URL ni en redirecciones");
}
main().catch((e) => { console.error("FAIL " + e.stack); process.exitCode = 1; });
