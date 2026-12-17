"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const raiz = fs.existsSync(path.join(__dirname, "commands")) ? __dirname : path.join(__dirname, "..");
const { crearLetrasLocales } = require(path.join(raiz, "commands/multimedia/letrasLocales"));
const { mensajeFicha } = require(path.join(raiz, "commands/multimedia/ficha"));

const original = { titulo: "Luz de papel", artista: "Autor de prueba", album: "Prueba",
  duracion: 142, licencia: "propia", letra: "Escribo una estrella.\r\n\r\nLa guardo en el papel." };
const ficha = { title: "LUZ DE PAPEL", artist: original.artista, album: "Prueba", duration: 144 };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "nexa-letras-"));

try {
  let numero = 0;
  const consultar = (entradas) => {
    const ruta = path.join(dir, String(++numero) + ".json");
    fs.writeFileSync(ruta, JSON.stringify(entradas));
    return crearLetrasLocales({ ruta: () => ruta });
  };

  const leer = consultar([original]);
  const letra = leer(ficha);
  assert.equal(letra, "Escribo una estrella.\n\nLa guardo en el papel.");
  assert.match(mensajeFicha(ficha, letra), /\n📝 \*Letra\*\nEscribo una estrella\./u);
  assert.doesNotMatch(mensajeFicha(ficha, letra), /https?:|LRCLIB|MusicBrainz/iu);
  console.log("PASS Letra autorizada aparece como texto y conserva los versos");

  assert.equal(leer({ ...ficha, artist: "Otro" }), null);
  assert.equal(leer({ ...ficha, artist: "" }), null);
  assert.equal(leer({ ...ficha, duration: 189 }), null);
  assert.equal(leer({ ...ficha, album: "Contradictorio" }), null);
  assert.equal(consultar([original, { ...original, letra: "Otra versión" }])(ficha), null);
  console.log("PASS Descarta títulos ambiguos y diferencias de artista, duración o álbum");

  const exacta = { ...original, idVideo: "AAABBBCCCDD" };
  const consultaId = consultar([exacta]);
  const infoSinArtista = { title: "Video oficial sin etiquetas", canal: "Canal distinto", idVideo: exacta.idVideo };
  const complemento = consultaId(infoSinArtista, { incluirFicha: true });
  assert.equal(complemento.artista, original.artista);
  assert.match(mensajeFicha(infoSinArtista, complemento), /🎵 Luz de papel\nArtista: Autor de prueba\nCanal: Canal distinto\nÁlbum: Prueba/u);
  assert.equal(consultaId({ ...ficha, idVideo: "AAABBBCCCD2" }), null);
  assert.equal(consultaId(ficha), null);
  assert.equal(consultar([exacta, { ...exacta, letra: "Duplicada" }])(infoSinArtista), null);
  console.log("PASS Por ID exacto completa letra y ficha sin confundir artista con canal");

  for (const invalida of [
    { ...original, licencia: "desconocida" }, { ...original, licencia: undefined },
    { ...original, idVideo: "https://ejemplo.invalid/" }, { ...original, letra: "https://ejemplo.invalid/" }, { ...original, letra: "a".repeat(3601) },
    { ...original, letra: "Inyección\u202Eoculta" }, { ...original, duracion: "142" }
  ]) assert.equal(consultar([invalida])(ficha), null);
  console.log("PASS Rechaza derechos sin declarar, enlaces, texto excesivo y caracteres de control");

  const consulta = { title: original.titulo, artist: original.artista };
  const opciones = { consultaManual: true, incluirFicha: true };
  assert.equal(consultaId(consulta, opciones).artista, original.artista);
  assert.equal(consultar([exacta, original])(consulta, opciones), null);
  assert.equal(consultar([exacta])({ ...consulta, idVideo: "AAABBBCCCD2" }, opciones), null);
  for (const lrc of ["[00:02.00]Dos\n[00:01.00]Uno", "[04:00.00]Fuera de duración", "[00:03.12]https://ejemplo.invalid/"]) {
    assert.equal(consultar([{ ...original, lrc }])(consulta, opciones).lrc, undefined);
  }
  console.log("PASS Búsqueda directa exacta, coincidencia única y validación de tiempos .lrc");

  assert.equal(crearLetrasLocales({ ruta: () => undefined })(ficha), null);
  assert.equal(crearLetrasLocales({ ruta: () => path.join(dir, "ausente") })(ficha), null);
  assert.equal(crearLetrasLocales({ ruta: () => dir })(ficha), null);
  const mala = path.join(dir, "mal.json");
  fs.writeFileSync(mala, "{");
  assert.equal(crearLetrasLocales({ ruta: () => mala })(ficha), null);
  assert.equal(consultar([original, "x".repeat(260 * 1024)])(ficha), null);
  assert.doesNotMatch(mensajeFicha(ficha), /Letra/);
  console.log("PASS Sin archivo, con datos dañados o con catálogos grandes se conserva la ficha");
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
