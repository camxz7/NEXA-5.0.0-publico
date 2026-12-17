"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const raiz = fs.existsSync(path.join(__dirname, "commands")) ? __dirname : path.join(__dirname, "..");
const cargar = (rel) => require(path.join(raiz, rel));
const { emojiComando, reaccionarComando } = cargar("utils/reaccionComandos");
const { fichaDesdeYoutube, mensajeFicha } = cargar("commands/multimedia/ficha");

async function main() {
  assert.equal(emojiComando(" !Menú completo juegos "), "📋");
  assert.equal(emojiComando("nexa"), "📋");
  assert.equal(emojiComando("!voz: Hola"), "🎙️");
  assert.equal(emojiComando("!audio URL"), "🎵");
  assert.equal(emojiComando("!video URL"), "🎬");
  assert.equal(emojiComando("!traducir: texto"), "🤖");
  assert.equal(emojiComando("!dado"), "🎮");
  assert.equal(emojiComando("!banear"), "🛡️");
  assert.equal(emojiComando("!otro"), "📩");
  assert.equal(emojiComando("hola !audio"), null);
  assert.equal(emojiComando("!!"), null);
  assert.equal(emojiComando("!audio.com"), null);
  console.log("PASS Categorías, alias y mensajes normales");

  const chat = "0@g.us";
  const key = { id: "FICTICIO", remoteJid: chat, participant: "000@s.whatsapp.net", fromMe: false };
  const salidas = [];
  const receptor = { sendMessage: async (...args) => { salidas.push(args); } };
  await reaccionarComando(receptor, chat, key, "!audio URL");
  assert.deepEqual(salidas, [[chat, { react: { text: "🎵", key } }]]);
  assert.equal(await reaccionarComando(receptor, chat, { ...key, fromMe: true }, "!audio"), false);
  assert.equal(await reaccionarComando(receptor, "otro@g.us", key, "!audio"), false);
  assert.equal(await reaccionarComando(receptor, chat, key, "hola"), false);
  assert.equal(await reaccionarComando({ sendMessage: async () => { throw Error("simulado"); } }, chat, key, "!audio"), false);
  assert.equal(salidas.length, 1);
  console.log("PASS Reacción original; un fallo no interrumpe el comando");

  const ficha = fichaDesdeYoutube({ title: "Video", track: "Canción", artists: ["Ana", "José", "Ana"], album: "Álbum", duration: 187 });
  assert.equal(mensajeFicha(ficha), "✅ Descarga completada\n🎵 Canción\nArtista: Ana, José\nÁlbum: Álbum\nDuración: 3:07");
  const sin = fichaDesdeYoutube({ title: "Solo video\n*Texto*", uploader: "No es artista", album: {}, duration: null });
  assert.equal(mensajeFicha(sin), "✅ Descarga completada\n🎵 Solo video Texto\nCanal: No es artista");
  assert.equal(sin.artist, "");
  assert.equal(fichaDesdeYoutube({ track: {}, title: null, artist: "María", artists: [2] }).artist, "María");
  console.log("PASS Metadatos parciales; no atribuye el canal como artista");

  const moduloDescargas = path.join(raiz, "commands/multimedia/downloader.js");
  const logs = [];
  const archivos = [];
  let rechazar = false;
  require.cache[moduloDescargas] = { exports: {
    descargarMedia: async (_url, { tipo }) => {
      if (rechazar) throw Error("descarga simulada fallida");
      return { metadata: { ...ficha, ext: tipo === "audio" ? "mp3" : "mp4" }, filePath: "/ficticio" };
    },
    limpiarDescarga: (d) => { if (d) archivos.push(d.filePath); },
  }};
  require.cache[path.join(raiz, "utils/logger.js")] = { exports: {
    info: (...args) => logs.push(args.join(" ")), warn() {}, error() {}, debug() {},
  }};
  const { manejar } = cargar("commands/multimedia");
  async function cmd(tipo, envia) {
    const texto = `!${tipo} https://youtu.be/AAAAAAAAAAA`;
    return manejar(texto.toLowerCase(), texto, {}, chat, key.participant, { sendMessage: envia }, false);
  }
  const audio = [];
  await cmd("audio", async (_j, contenido) => { audio.push(contenido); });
  assert.ok(audio[1].audio);
  assert.equal(audio[2].text, mensajeFicha(ficha));
  assert.match(logs[0], /^NEXA_MEDIA_ENTREGADA comando=!audio tipo=audio modo=anonimo$/);
  console.log("PASS Audio: ficha después del archivo y registro sin datos privados");
  const video = [];
  await cmd("video", async (_j, contenido) => { video.push(contenido); });
  assert.ok(video[1].video);
  assert.equal(video[1].caption, mensajeFicha(ficha));
  assert.equal(logs.length, 2);
  assert.equal(archivos.length, 2);
  console.log("PASS Video: adjunta la ficha en el mismo envío y mantiene limpieza");
  rechazar = true;
  await cmd("audio", async () => {});
  assert.equal(logs.length, 2);
  assert.equal(archivos.length, 2);
  console.log("PASS No informa entrega si falla la descarga");
}
main().catch((e) => { console.error("FAIL " + e.stack); process.exitCode = 1; });
