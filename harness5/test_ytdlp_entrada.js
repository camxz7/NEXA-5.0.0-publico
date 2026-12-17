"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const raiz = fs.existsSync(path.join(__dirname, "commands")) ? __dirname : path.resolve(__dirname, "..");

function cargar(rel, dependencias) {
  const archivo = path.join(raiz, rel);
  const mod = { exports: {} };
  const envolver = new vm.Script("(function(require, module, __dirname) {\n" +
    fs.readFileSync(archivo, "utf8") + "\n})", { filename: archivo }).runInThisContext();
  envolver((id) => {
    if (Object.hasOwn(dependencias, id)) return dependencias[id];
    if (id === "fs" || id === "path") return require(id);
    throw new Error("Dependencia no simulada: " + id);
  }, mod, path.dirname(archivo));
  return mod.exports;
}

const util = cargar("commands/multimedia/utils.js", { "../../utils/procesosMultimedia": {} });
const vacias = Object.fromEntries([
  "../../utils/aritmetica", "../../config/config", "./ffmpeg", "./jamendo", "./comandoLetra",
  "./cookies", "./voz", "../../utils/plataforma", "../../utils/operacionPrivada",
].map((key) => [key, {}]));

async function ejecutar(text) {
  const out = { mensajes: [], pasos: [], fallos: [], descargas: [] };
  const { manejar } = cargar("commands/multimedia/index.js", {
    ...vacias, "./utils": util, "../../utils/logger": { info() {} },
    "../../utils/procesosMultimedia": { comprobarAbierto() {} },
    "./downloader": { async descargarMedia(url, opciones) {
      out.descargas.push({ url, opciones });
      return { filePath: "/simulado.mp4", metadata: { ext: "mp4" } };
    }, limpiarDescarga() {} },
    "./ficha": { mensajeFicha: () => "ficha" },
    "./letrasLocales": { buscarLetraLocal: () => null },
    "./catalogoCancion": { consultarCatalogoCancion: async () => null },
    "../../utils/avisoProceso": { avisarProceso() { out.pasos.push("progreso"); } },
    "../../utils/errores": { informarFalloComando(comando, etapa, error) {
      out.fallos.push({ comando, etapa, codigo: error.code }); return "a1b2c3";
    } },
  });
  const sock = { async sendMessage(_destino, mensaje) { out.mensajes.push(mensaje); } };
  const estado = {
    iniciar() { out.pasos.push("inicio"); },
    terminar(exito, motivo) { out.pasos.push(exito ? "ok" : motivo); },
  };
  assert.equal(await manejar(text, text, {}, "simulado", "owner", sock, false, estado), true);
  return out;
}

(async () => {
  const id = "dQw4w9WgXcQ";
  for (const [url, codigo] of [
    ["no es un enlace", "YTDLP_URL_INVALIDA"],
    ["youtu.be/" + id, "YTDLP_URL_INVALIDA"],
    ["https://example.org/video", "YTDLP_URL_HOST"],
    ["https://www.youtube.com/watch?v=" + id + "&list=PLdemo", "YTDLP_URL_PLAYLIST"],
    ["https://usuario:PRIVADO@www.youtube.com/watch?v=" + id, "YTDLP_URL_INVALIDA"],
    ["https://www.youtube.com/watch?v=" + id + "&v=" + id, "YTDLP_URL_INVALIDA"],
  ]) {
    const out = await ejecutar("!mp4 " + url);
    assert.deepEqual(out.pasos, ["entrada"]);
    assert.deepEqual(out.descargas, []);
    assert.deepEqual(out.fallos, [{ comando: "!mp4", etapa: "ejecucion", codigo }]);
    assert.match(out.mensajes[0].text, /ref a1b2c3/);
    assert.doesNotMatch(JSON.stringify(out), /PRIVADO/);
  }
  const video = await ejecutar("!mp4 https://youtu.be/" + id + "?si=seguimiento");
  assert.equal(video.descargas[0].url, "https://youtu.be/" + id);
  assert.equal(video.descargas[0].opciones.soloMp4, true);
  assert.deepEqual(video.pasos, ["inicio", "progreso", "ok"]);
  assert.equal(video.mensajes[0].mimetype, "video/mp4");
  const spotify = await ejecutar("!mp4 https://open.spotify.com/track/ejemplo");
  assert.deepEqual(spotify.descargas, []);
  assert.match(spotify.mensajes[0].text, /Spotify/);
  const sinArgumentos = await ejecutar("!mp4");
  assert.match(sinArgumentos.mensajes[0].text, /Uso/);
  console.log("PASS 9 escenarios de enlaces multimedia sin red");
})().catch((error) => { console.error(error); process.exitCode = 1; });
