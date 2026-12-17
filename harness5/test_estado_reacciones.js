"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { crearReaccionEstado, usaReaccionEstado } = require("./utils/reaccionComandos");
const key = { remoteJid: "12345@s.whatsapp.net", id: "PRUEBA", fromMe: false };
const tick = () => new Promise((resolve) => setImmediate(resolve));

async function main() {
  assert.equal(usaReaccionEstado("!audio URL"), true);
  assert.equal(usaReaccionEstado("!preguntas: texto"), true);
  assert.equal(usaReaccionEstado("!voz: Hola"), true);
  for (const comando of ["!voces", "!menu", "hola", "!audio-mal"]) assert.equal(usaReaccionEstado(comando), false);
  console.log("PASS Estados solo para comandos que pueden tardar");

  let terminarEnvio;
  const primerEnvio = new Promise((resolve) => { terminarEnvio = resolve; });
  const recibidas = [];
  const lento = { async sendMessage(jid, { react }) { recibidas.push([jid, react]); if (react.text === "⏳") await primerEnvio; } };
  let estado = crearReaccionEstado(lento, key.remoteJid, key);
  void estado.iniciar();
  void estado.iniciar();
  const final = estado.terminar(true);
  await tick();
  assert.deepEqual(recibidas.map(([, react]) => react.text), ["⏳"]);
  terminarEnvio();
  await final;
  await estado.terminar(false);
  assert.deepEqual(recibidas.map(([, react]) => react.text), ["⏳", "✅"]);
  assert.equal(recibidas.every(([jid, react]) => jid === key.remoteJid && react.key === key), true);
  console.log("PASS Reemplaza la reacción del mismo mensaje, en orden y sin duplicados");

  const intentos = [];
  estado = crearReaccionEstado({ async sendMessage(_j, { react }) {
    intentos.push(react.text);
    if (react.text === "⏳") throw Error("simulado");
  } }, key.remoteJid, key);
  void estado.iniciar();
  await estado.terminar(false);
  assert.deepEqual(intentos, ["⏳", "❌"]);
  console.log("PASS Un fallo de red del primer emoji no bloquea el último");

  for (const [comando, esperado] of [
    ["!audio URL", ["🎧", "🎵"]], ["!mp3 URL", ["🎧", "🎵"]], ["!mp4 URL", ["🎞️", "🎬"]], ["!voz texto", ["🎙️", "🔊"]],
    ["!resumir: artículo", ["📖", "📝"]], ["!traducir: hola", ["🌐", "🔤"]],
    ["!codigo: ejemplo", ["🧩", "💻"]], ["!explicar: ejemplo", ["🧠", "📚"]],
    ["!analizar: ejemplo", ["🔍", "📊"]],
  ]) {
    const vistos = [];
    const reaccion = crearReaccionEstado({ async sendMessage(_jid, { react }) { vistos.push(react.text); } }, key.remoteJid, key, comando);
    void reaccion.iniciar();
    await reaccion.terminar(true);
    assert.deepEqual(vistos, esperado);
  }
  for (const [motivo, emoji] of [["entrada", "⚠️"], ["acceso", "🚫"], ["limite", "⌛"], [undefined, "❌"]]) {
    const vistos = [];
    const reaccion = crearReaccionEstado({ async sendMessage(_jid, { react }) { vistos.push(react.text); } }, key.remoteJid, key, "!audio");
    await reaccion.terminar(false, motivo);
    assert.deepEqual(vistos, [emoji]);
  }
  console.log("PASS Paletas según comando y errores según motivo");

  process.env.OWNER = "12345";
  let modo = "bien";
  const descargas = [];
  const gr = require("./providers/groq");
  gr.habilitado = true;
  gr.llamar = async () => modo === "bien"
    ? { ok: true, texto: "❌ es un símbolo" }
    : { ok: false, mensaje: "Proveedor no disponible.", http: 503 };
  const mmPath = require.resolve("./commands/multimedia/downloader");
  require.cache[mmPath] = { exports: {
    descargarMedia: async (url, opciones) => {
      descargas.push({ url, ...opciones });
      if (modo !== "bien") throw Object.assign(new Error("simulado"), { code: "YTDLP_COOKIES_SESION" });
      return { filePath: "/ficticio", metadata: { title: "Pista", artist: "Autor de prueba", ext: "mp4", duration: 12 } };
    }, limpiarDescarga() {},
  }};

  const b = require("@whiskeysockets/baileys");
  await require("./index.js").startBot();
  let numero = 0;
  async function emitir(text) {
    b.__reacciones.length = 0;
    b.__out.length = 0;
    const entrada = { ...key, id: "ESTADO" + (++numero) };
    await b.__h["messages.upsert"]({ type: "notify", messages: [{ key: entrada, message: { conversation: text } }] });
    await tick();
    assert.ok(b.__reacciones.every(({ c }) => c.react.key.id === entrada.id));
    return { emojis: b.__reacciones.map(({ c }) => c.react.text), textos: b.__out.map(({ c }) => c.text ?? "") };
  }
  let salida = await emitir("!video https://youtu.be/AAAAAAAAAAA");
  assert.deepEqual(salida.emojis, ["🎞️", "🎬"]);
  assert.ok(b.__out.some(({ c }) => c.video));
  modo = "mal";
  salida = await emitir("!video https://youtu.be/AAAAAAAAAAA");
  assert.deepEqual(salida.emojis, ["🎞️", "🚫"]);
  assert.match(salida.textos.at(-1), /sesión de YouTube/);
  console.log("PASS Despachador real: video entregado o sesión rechazada");

  modo = "bien";
  salida = await emitir("!audio https://youtu.be/AAAAAAAAAAA");
  assert.deepEqual(salida.emojis, ["🎧", "🎵"]);
  const envioAudio = b.__out.findIndex(({ c }) => Boolean(c.audio));
  const envioFicha = b.__out.findIndex(({ c }) => /Descarga completada/.test(c.text ?? ""));
  assert.ok(envioAudio >= 0 && envioAudio < envioFicha);
  assert.doesNotMatch(salida.textos.at(-1), /MusicBrainz|LRCLIB/);
  assert.deepEqual((await emitir("!audio")).emojis, ["⚠️"]);
  console.log("PASS Entrega primero el audio y usa ficha básica si no hay letra");

  await emitir("!mp3 https://youtu.be/AAAAAAAAAAA");
  assert.equal(descargas.at(-1).tipo, "audio");
  assert.equal(b.__out.find(({ c }) => c.audio).c.mimetype, "audio/mpeg");
  await emitir("!mp4 https://youtu.be/AAAAAAAAAAA");
  assert.equal(descargas.at(-1).soloMp4, true);
  assert.equal(b.__out.find(({ c }) => c.video).c.mimetype, "video/mp4");
  assert.match((await emitir("!letra Autor de prueba | Pista")).textos.at(-1), /Aún no hay un catálogo/);
  console.log("PASS Despachador real: MP3 y MP4 conservan el flujo; letras reporta catálogo ausente");

  const archivo = path.resolve("data", "letra-prueba.json");
  process.env.NEXA_LYRICS_FILE = archivo;
  const sincronizada = "[00:01.00]Línea de prueba\n[00:03.00]Otra línea";
  fs.writeFileSync(archivo, JSON.stringify([{
    titulo: "Pista", artista: "Autor de prueba", duracion: 12, licencia: "propia", letra: "Línea de prueba\nOtra línea",
    lrc: sincronizada,
  }, {
    titulo: "Por ID", artista: "Otra autora", idVideo: "BBBBBBBBBBC", duracion: 20, licencia: "autorizada", letra: "Texto de prueba",
  }]));
  const fetchOriginal = globalThis.fetch;
  let externos = 0;
  globalThis.fetch = async () => { externos++; throw Error("No consultar catálogos externos"); };
  try {
    salida = await emitir("!audio https://youtu.be/BBBBBBBBBBB");
    assert.deepEqual(salida.emojis, ["🎧", "🎵"]);
    const audio = b.__out.findIndex(({ c }) => Boolean(c.audio));
    const fichaConLetra = b.__out.findIndex(({ c }) => /📝 \*Letra\*\nLínea de prueba\nOtra línea/u.test(c.text ?? ""));
    assert.ok(audio >= 0 && audio < fichaConLetra);
    assert.doesNotMatch(salida.textos.at(-1), /https?:/);
    const previo = descargas.length;
    salida = await emitir("!letra autor de prueba | PISTA");
    assert.deepEqual(salida.emojis, ["📝"]);
    assert.match(salida.textos.at(-1), /Línea de prueba/);
    assert.doesNotMatch(salida.textos.at(-1), /https?:|\[00:/);
    await emitir("!letra lrc Autor de prueba | Pista");
    const adjunto = b.__out.find(({ c }) => c.document).c;
    assert.equal(adjunto.fileName, "letra.lrc");
    assert.equal(adjunto.document.toString("utf8"), sincronizada + "\n");
    assert.match((await emitir("!letra https://youtu.be/BBBBBBBBBBC")).textos.at(-1), /Texto de prueba/);
    assert.match((await emitir("!letra lrc https://youtu.be/BBBBBBBBBBC")).textos.at(-1), /no tiempos sincronizados/);
    assert.equal(descargas.length, previo);
    assert.equal(externos, 0);
    console.log("PASS Despachador real: letras en mensaje o .lrc, sin descargas ni consultas externas");
  } finally {
    globalThis.fetch = fetchOriginal;
    delete process.env.NEXA_LYRICS_FILE;
    fs.rmSync(archivo, { force: true });
  }
  console.log("PASS WhatsApp simulado: después del MP3 muestra letra local sin consultas ni enlaces");

  modo = "bien";
  salida = await emitir("!preguntas: ejemplo exitoso");
  assert.deepEqual(salida.emojis, ["🤔", "💡"]);
  assert.match(salida.textos.at(-1), /❌ es un símbolo/);
  modo = "mal";
  salida = await emitir("!preguntas: pregunta diferente");
  assert.deepEqual(salida.emojis, ["🤔", "❌"]);
  assert.match(salida.textos.at(-1), /Proveedor no disponible/);
  gr.habilitado = false;
  assert.deepEqual((await emitir("!preguntas: sin configurar")).emojis, ["⚠️"]);
  console.log("PASS Despachador real: IA distingue el resultado del contenido de la respuesta");

  assert.deepEqual((await emitir("!voz:")).emojis, ["🎙️", "⚠️"]);
  assert.deepEqual((await emitir("!voz lista")).emojis, ["🎛️"]);
  assert.deepEqual((await emitir("!menu")).emojis, ["📋"]);
  assert.deepEqual((await emitir("hola")).emojis, []);
  console.log("PASS Voz inválida falla; menú conserva su emoji y charla no reacciona");
}
main().then(() => process.exit(0)).catch((error) => { console.error("FAIL " + error.stack); process.exit(1); });
