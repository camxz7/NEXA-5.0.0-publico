"use strict";

const assert = require("node:assert/strict");
const { crearJamendo, parsearConsulta } = require("./commands/multimedia/jamendo");
const base = {
  id: "123", name: "Pista ficticia", artist_name: "Autora de prueba", duration: 24,
  audiodownload_allowed: true, license_ccurl: "http://creativecommons.org/licenses/by-nc-sa/4.0/",
  audiodownload: "https://prod-1.storage.jamendo.com/download/track/123/mp31/",
};
const audio = Buffer.from([0xff, 0xfb, 0x90, 0x00, ...Array(420).fill(0)]);
const buscar = { titulo: base.name, artista: base.artist_name };
const ok = (results) => Response.json({ headers: { status: "success" }, results });
const mp3 = () => new Response(audio, { headers: { "content-type": "audio/mpeg" } });
const config = () => ({ modo: "1", id: "local-test-id" });
const nada = async () => { throw new Error("No debía entregar"); };

async function main() {
  assert.deepEqual(parsearConsulta("!jamendo Autora de prueba | Pista ficticia"), buscar);
  assert.deepEqual(parsearConsulta("!jamendo https://www.jamendo.com/track/123/titulo"), { id: "123" });
  for (const t of ["!jamendo", "!jamendo Artist\t| Pista", "!jamendo https://www.jamendo.com.invalid/track/123",
    "!jamendo https://open.spotify.com/track/123", "!jamendo https://jamendo.com:8080/track/123"]) assert.equal(parsearConsulta(t), null);
  console.log("PASS Jamendo acepta texto estructurado o URL canónica propia");

  for (const configuracion of [() => ({ modo: "0", id: "abcd" }), () => ({ modo: "1", id: "709fa152" })]) {
    const c = crearJamendo({ configuracion, fetchFn: async () => { assert.fail("No consultar deshabilitado"); } });
    await assert.rejects(c.ejecutar(buscar, nada), { code: "JAMENDO_CONFIG" });
  }
  console.log("PASS No usa la red sin habilitación explícita y credencial propia");

  const bloqueos = [
    [[{ ...base, name: "Cover" }], "JAMENDO_NO_ENCONTRADA"],
    [[base, { ...base, id: "124" }], "JAMENDO_AMBIGUO"],
    [[{ ...base, audiodownload_allowed: false }], "JAMENDO_PERMISO"],
    [[{ ...base, audiodownload_allowed: "true" }], "JAMENDO_PERMISO"],
    [[{ ...base, license_ccurl: "https://creativecommons.org/licenses/by-nd/4.0/" }], "JAMENDO_PERMISO"],
    [[{ ...base, license_ccurl: "https://creativecommons.org.invalid/licenses/by/4.0/" }], "JAMENDO_PERMISO"],
    [[{ ...base, audiodownload: "https://prod-1.storage.jamendo.com.invalid/download/track/123/mp31/" }], "JAMENDO_RESPUESTA"],
    [[{ ...base, audiodownload: "https://prod-1.storage.jamendo.com/download/track/456/mp31/" }], "JAMENDO_RESPUESTA"],
    [[{ ...base, duration: 900 }], "JAMENDO_TAMANO"],
  ];
  for (const [results, code] of bloqueos) {
    let consultas = 0;
    const c = crearJamendo({ configuracion: config, fetchFn: async () => { consultas++; return ok(results); } });
    await assert.rejects(c.ejecutar(buscar, nada), { code });
    assert.equal(consultas, 1);
  }
  console.log("PASS No descarga duplicados, versiones distintas, licencias dudosas ni ubicaciones no esperadas");

  for (const [respuesta, code] of [
    [() => new Response("<html>", { headers: { "content-type": "text/html" } }), "JAMENDO_RESPUESTA"],
    [() => new Response(audio, { headers: { "content-type": "audio/mpeg", "content-length": "8388609" } }), "JAMENDO_TAMANO"],
    [() => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(8388609)); c.close(); } }),
      { headers: { "content-type": "audio/mpeg" } }), "JAMENDO_TAMANO"],
    [() => new Response("<html>error</html>", { headers: { "content-type": "text/html", "content-disposition": "attachment; filename=archivo.mp3" } }), "JAMENDO_RESPUESTA"],
    [() => new Response("archivo no válido", { headers: { "content-type": "audio/mpeg" } }), "JAMENDO_RESPUESTA"],
  ]) {
    const c = crearJamendo({ configuracion: config, fetchFn: async (url) => url.hostname === "api.jamendo.com" ? ok([base]) : respuesta() });
    await assert.rejects(c.ejecutar(buscar, nada), { code });
  }
  console.log("PASS Rechaza cuerpos incompatibles y archivos grandes incluso sin longitud anunciada");

  const recibido = [];
  const c = crearJamendo({ configuracion: config, fetchFn: async (url, opts) => {
    assert.equal(opts.redirect, "error");
    assert.ok(opts.signal instanceof AbortSignal);
    assert.equal(opts.headers.cookie, undefined);
    if (url.hostname === "api.jamendo.com") {
      assert.equal(url.searchParams.get("name"), base.name);
      assert.equal(url.searchParams.get("artist_name"), base.artist_name);
      assert.equal(url.searchParams.get("type"), "single albumtrack");
      return ok([base]);
    }
    assert.equal(url.search, "");
    return new Response(audio, { headers: { "content-type": "text/html; charset=UTF-8",
      "content-disposition": "attachment; filename*=UTF-8''pista.mp3" } });
  } });
  let terminar;
  const ejecucion = c.ejecutar(buscar, async (r) => {
    recibido.push(r);
    await new Promise((resolve) => { terminar = resolve; });
  });
  while (!terminar) await new Promise((r) => setImmediate(r));
  await assert.rejects(c.ejecutar(buscar, nada), { code: "JAMENDO_LIMITE" });
  terminar();
  await ejecucion;
  await assert.rejects(c.ejecutar(buscar, nada), { code: "JAMENDO_LIMITE" });
  assert.deepEqual(recibido[0].mp3, audio);
  assert.equal(recibido[0].enlace, "https://www.jamendo.com/track/123");
  console.log("PASS Una descarga en memoria y límite de uso hasta finalizar el envío");

  process.env.OWNER = "12345";
  const b = require("@whiskeysockets/baileys");
  await require("./index.js").startBot();
  async function emitir(text, id) {
    b.__out.length = 0;
    b.__reacciones.length = 0;
    const key = { remoteJid: "12345@s.whatsapp.net", id, fromMe: false };
    await b.__h["messages.upsert"]({ type: "notify", messages: [{ key, message: { conversation: text } }] });
    await new Promise((resolve) => setImmediate(resolve));
    return { enviados: b.__out.map(({ c }) => c), emojis: b.__reacciones.map(({ c }) => c.react.text) };
  }
  globalThis.fetch = async (url) => {
    if (url.hostname === "api.jamendo.com") return ok([base]);
    if (url.hostname === "prod-1.storage.jamendo.com") return mp3();
    assert.fail("No contactar otras fuentes");
  };
  assert.match((await emitir("!menu musica", "menu")).enviados[0].text, /!jamendo/);
  assert.match((await emitir("!mp3 https://open.spotify.com/track/ABC", "spot")).enviados[0].text, /Spotify no ofrece el archivo/);
  assert.match((await emitir("!jamendo Autora de prueba | Pista ficticia", "deshabilitado")).enviados[0].text, /no está habilitado/);
  process.env.NEXA_JAMENDO_NONCOMMERCIAL = "1";
  process.env.JAMENDO_CLIENT_ID = "local-test-id";
  const salida = await emitir("!jamendo https://www.jamendo.com/track/123", "activo");
  assert.deepEqual(salida.emojis, ["🎧", "🎵"]);
  assert.equal(salida.enviados.length, 2);
  assert.match(salida.enviados[0].text, /Artista: Autora de prueba\nFuente: Jamendo\nhttps:\/\/www.jamendo.com\/track\/123/);
  assert.match(salida.enviados[0].text, /CC BY-NC-SA 4.0/);
  assert.deepEqual(salida.enviados[1].audio, audio);
  assert.equal(salida.enviados[1].mimetype, "audio/mpeg");
  console.log("PASS Despachador real simulado: explica Spotify y entrega créditos seguidos del MP3");
}
main().then(() => process.exit(0)).catch((error) => { console.error("FAIL " + error.stack); process.exit(1); });
