"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const raiz = fs.existsSync(path.join(__dirname, "commands")) ? __dirname : path.join(__dirname, "..");
const { manejarLetra } = require(path.join(raiz, "commands/multimedia/comandoLetra"));

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nexa-letra-web-"));
  const previo = process.env.NEXA_LYRICS_FILE;
  const fetchPrevio = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("No debe consultar la web"); };
  const comando = async texto => {
    const mensajes = [];
    await manejarLetra(texto, "chat-secreto", { sendMessage: async (_, contenido) => mensajes.push(contenido) });
    assert.equal(mensajes.length, 1);
    return mensajes[0];
  };
  const enlace = mensaje => {
    assert.equal(mensaje.linkPreview, null);
    assert.match(mensaje.text, /resultado no verificado/u);
    const url = new URL(mensaje.text.match(/https:\/\/\S+/u)[0]);
    assert.equal(url.origin + url.pathname, "https://www.google.com/search");
    assert.deepEqual([...url.searchParams.keys()], ["q"]);
    assert.ok(!url.searchParams.get("q").includes("chat-secreto"));
    return url.searchParams.get("q");
  };
  try {
    delete process.env.NEXA_LYRICS_FILE;
    assert.equal(enlace(await comando("!letra Yan Block | 444 (Remix) & más")), "Yan Block 444 (Remix) & más letra");
    console.log("PASS Sin catálogo ofrece Google con título y artista escapados");

    assert.equal(enlace(await comando("!letra Jam Block | 444 remix")), "Yan Block 444 (Remix) letra");
    assert.equal(enlace(await comando("!letra Hades 66 | La Noche Más Linda del Mundo")), "Hades66 LNMLDM letra");
    assert.equal(enlace(await comando("!letra Jam Block | 444")), "Jam Block 444 letra");
    assert.equal(enlace(await comando("!letra Otra Banda | 444 remix")), "Otra Banda 444 remix letra");
    console.log("PASS Google corrige solo los pares conocidos, sin confundir el original con el remix");

    assert.equal(enlace(await comando("!letra https://youtu.be/AAABBBCCCDD?si=privado")), "letra YouTube AAABBBCCCDD");
    assert.doesNotMatch((await comando("!letra https://example.invalid/")).text, /https:\/\//u);
    console.log("PASS Solo usa ID validado y nunca incluye rastreadores");

    process.env.NEXA_LYRICS_FILE = path.join(dir, "letras.json");
    fs.writeFileSync(process.env.NEXA_LYRICS_FILE, JSON.stringify([{
      artista:"Nexa Demo", titulo:"Luz de papel", duracion:142, licencia:"propia",
      letra:"Verso de prueba, no una canción real.", idVideo:"AAABBBCCCDD"
    }, {
      artista:"Jam Block", titulo:"444 remix", duracion:150, licencia:"propia",
      letra:"Texto sintético para comprobar el catálogo local."
    }]));
    assert.match((await comando("!letra Nexa Demo | Luz de papel")).text, /Verso de prueba/u);
    const sinTiempos = await comando("!letra lrc Nexa Demo | Luz de papel");
    assert.match(sinTiempos.text, /no tiempos sincronizados/u);
    assert.doesNotMatch(sinTiempos.text, /google\.com/u);
    assert.match((await comando("!letra Jam Block | 444 remix")).text, /Texto sintético/u);
    assert.equal(enlace(await comando("!letra Hades66 | LNMLDM")), "Hades66 LNMLDM letra");
    console.log("PASS El catálogo autorizado conserva prioridad y no inventa tiempos");
  } finally {
    if (previo === undefined) delete process.env.NEXA_LYRICS_FILE;
    else process.env.NEXA_LYRICS_FILE = previo;
    globalThis.fetch = fetchPrevio;
    fs.rmSync(dir, {recursive:true,force:true});
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
