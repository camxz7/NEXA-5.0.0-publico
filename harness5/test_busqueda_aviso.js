"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const raiz = fs.existsSync(path.join(__dirname, "commands")) ? __dirname : path.join(__dirname, "..");
const cargar = (rel) => require(path.join(raiz, rel));
const { generarMenu, responderBusqueda, leerMenu } = cargar("utils/menuComandos");
const { emojiComando } = cargar("utils/reaccionComandos");
const { avisarProceso } = cargar("utils/avisoProceso");

async function main() {
  const menu = generarMenu();
  assert.match(menu, /!buscar música/);
  assert.match(menu, /!menu multimedia/);
  assert.match(generarMenu(leerMenu("!menú completo canciones").seccion), /!buscar canción/);
  assert.doesNotMatch(menu, /!panel|!buscararchivo/);
  console.log("PASS Menú corto, alias de canciones y acceso visible al buscador");

  assert.match(responderBusqueda("MÚSICA"), /!audio/);
  assert.match(responderBusqueda("!traducir"), /Comandos encontrados\*\n• !traducir:/);
  assert.match(responderBusqueda("mp3"), /musica/);
  assert.match(responderBusqueda("dado"), /!dado/);
  assert.equal((responderBusqueda("música").match(/^• /gm) || []).length, 6);
  console.log("PASS Búsqueda local por comando exacto, acentos y tema, con límite");

  assert.doesNotMatch(responderBusqueda("!panel"), /!panel/);
  assert.match(responderBusqueda("!panel", { ownerPrivado: true }), /!panel · sistema/);
  assert.doesNotMatch(responderBusqueda("sticker"), /!sticker/);
  assert.match(responderBusqueda(""), /Buscar en Nexa/);
  assert.match(responderBusqueda("a".repeat(97)), /máximo/);
  assert.match(responderBusqueda("voz\nsegunda línea"), /en una línea/);
  assert.equal(emojiComando("!buscar voz"), "🔎");
  console.log("PASS Respeta el acceso privado y excluye comandos no disponibles");

  const pista = "Ángel & Niño + artista";
  const enlace = new URL(responderBusqueda("canción " + pista).split("\n")[1]);
  assert.equal(enlace.origin, "https://www.youtube.com");
  assert.equal(enlace.pathname, "/results");
  assert.equal(enlace.searchParams.get("search_query"), pista);
  assert.equal(enlace.searchParams.size, 1);
  console.log("PASS Enlace directo de búsqueda sin API, cookies ni descarga automática");

  const vistos = [];
  assert.equal(await avisarProceso(async t => { vistos.push(t); }, "🎬", "Preparando el video", "Te lo envío al terminar."),
    true);
  assert.deepEqual(vistos, ["🎬 *Preparando el video*\nTe lo envío al terminar."]);
  assert.equal(await avisarProceso(async () => { throw Error("simulado"); }, "🎵", "Preparando", "Espera."), false);
  console.log("PASS Tarjeta de trabajo y recuperación si el aviso no se entrega");

  const b = cargar("node_modules/@whiskeysockets/baileys");
  const app = cargar("index");
  await app.startBot();
  try {
    const from = "700@s.whatsapp.net";
    const clave = { remoteJid: from, id: "BUSCAR" };
    const entrar = (key, conversation) => b.__h["messages.upsert"]({ type: "notify", messages: [{ key, message: { conversation } }] });
    await entrar(clave, "!buscar voz");
    assert.equal(b.__reacciones.length, 1);
    assert.deepEqual(b.__reacciones[0].c.react, { text: "🔎", key: clave });
    assert.match(b.__out.at(-1).c.text, /!voz · multimedia/);
    await entrar(clave, "!buscar voz");
    await entrar({ remoteJid: from, id: "CHARLA" }, "hola");
    assert.equal(b.__reacciones.length, 1);
    console.log("PASS WhatsApp simulado: reacción al mensaje original y respuesta real del buscador");
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = async (url) => {
      if (url.hostname === "itunes.apple.com") return new Response(null, { status: 503 });
      assert.equal(url.hostname, "musicbrainz.org");
      return Response.json({ recordings: [{ title: "Pista ficticia", "artist-credit": [{ name: "Autora" }],
        length: 35000, "first-release-date": "2022" }] });
    };
    try {
      const fromFicha = "701@s.whatsapp.net";
      await entrar({ remoteJid: fromFicha, id: "FICHA" }, "!ficha Autora | Pista ficticia");
      assert.match(b.__out.at(-1).c.text, /Pista ficticia[\s\S]*Artista: Autora[\s\S]*Fuente: MusicBrainz/);
    } finally { globalThis.fetch = fetchOriginal; }
    console.log("PASS WhatsApp simulado entrega una ficha aunque falle iTunes");
  } finally { await app.cerrarBot?.(); }
}
main().catch((e) => { console.error("FAIL " + e.stack); process.exitCode = 1; });
