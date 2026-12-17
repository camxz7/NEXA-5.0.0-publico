"use strict";

const assert = require("node:assert/strict");
const { crearCatalogoCancion } = require("./commands/multimedia/catalogoCancion");
const { manejarFicha } = require("./commands/multimedia/comandoLetra");
const { mensajeFicha } = require("./commands/multimedia/ficha");

const base = {
  musicaPublica: true, title: "Bahía del Sur", artist: "Ana Pérez", duration: 186, idVideo: "NO_ENVIAR",
  cookies: "SECRETO", chat: "PRIVADO",
};
const cancion = {
  wrapperType: "track", kind: "song", trackName: "Bahia del sur", artistName: "Ana Pérez",
  trackTimeMillis: 186220, collectionName: "Puertos", primaryGenreName: "Pop", releaseDate: "1999-01-14T08:00:00Z",
  previewUrl: "https://no-retransmitir.test", lyrics: "no transmitir",
};
const responder = (...results) => new Response(JSON.stringify({ results }));
const consulta = (...resultados) => crearCatalogoCancion({ fetchFn: async () => responder(...resultados), habilitado: () => true });

async function main() {
  const peticiones = [];
  let tiempo = 1000;
  const buscar = crearCatalogoCancion({ ahora: () => tiempo, habilitado: () => true, fetchFn: async (url, opciones) => {
    peticiones.push([url, opciones]);
    return responder(cancion);
  }});
  const ficha = await buscar(base);
  assert.deepEqual(ficha, { album: "Puertos", genero: "Pop", anio: "1999" });
  const texto = mensajeFicha(base, { letra: "LETRA AUTORIZADA" }, ficha);
  assert.match(texto, /Álbum \(iTunes\): Puertos/);
  assert.match(texto, /Año de esta edición \(iTunes\): 1999/);
  assert.match(texto, /Género \(iTunes\): Pop/);
  assert.match(texto, /LETRA AUTORIZADA/);
  assert.doesNotMatch(texto, /https:|no transmitir/);
  console.log("PASS Ficha con álbum, género y año, preservando letra local sin URLs");

  const [[u, opciones]] = peticiones;
  assert.equal(u.origin, "https://itunes.apple.com");
  assert.equal(u.searchParams.get("term"), "Ana Pérez Bahía del Sur");
  assert.equal(u.searchParams.get("country"), "CO");
  assert.equal(u.searchParams.get("entity"), "song");
  assert.equal(opciones.redirect, "error");
  assert.doesNotMatch(u.href + JSON.stringify(opciones.headers), /SECRETO|PRIVADO|NO_ENVIAR/);
  console.log("PASS Consulta solo título y artista, basta un host fijo");

  assert.equal(await buscar(base), null);
  tiempo += 3300;
  for (const entrada of [{ ...base, musicaPublica: false }, { ...base, musicaPublica: undefined },
    { ...base, artist: "" }, { ...base, title: "https://privado.test" }]) assert.equal(await buscar(entrada), null);
  assert.equal(await buscar(base, { titulo: "t", artista: "a", album: "local", letra: "autorizada" }), null);
  assert.equal(peticiones.length, 1);
  assert.ok(await buscar(base));
  assert.equal(peticiones.length, 2);
  assert.equal(await crearCatalogoCancion({ habilitado: () => false, fetchFn: () => assert.fail() })(base), null);
  console.log("PASS Frecuencia, filtro público, catálogo local completo y apagado");

  assert.deepEqual(await consulta(cancion, { ...cancion, collectionName: "Otra edición", releaseDate: "2001-01-14" })(base),
    { album: "", genero: "Pop", anio: "" });
  assert.equal(await consulta({ ...cancion, trackTimeMillis: 199200 }, { ...cancion, kind: "music-video" },
    { ...cancion, trackName: "En vivo: Bahía del Sur" })(base), null);
  assert.equal(await consulta(cancion)({ ...base, album: "Otra edición" }), null);
  console.log("PASS Rechaza versiones incorrectas y sólo muestra campos con consenso");

  const lento = crearCatalogoCancion({ habilitado: () => true, tiempo: 25, fetchFn: () => new Promise(() => {}) });
  assert.equal(await lento(base), null);
  for (const res of [new Response(null, { status: 429 }), new Response("roto"), new Response("{}", {headers: { "Content-Length": "1000000" }})]) {
    assert.equal(await crearCatalogoCancion({ habilitado: () => true, fetchFn: async () => res })(base), null);
  }
  assert.doesNotMatch(mensajeFicha(base, null, null), /iTunes/);
  console.log("PASS Caídas, tiempo de espera y tamaño de respuesta no interrumpen la ficha local");
  const candidatos = [cancion, { ...cancion, trackName: "Bahía del Sur - En Vivo" }];
  const directa = await consulta(...candidatos)({ title: "Bahía del Sur", artist: "Ana Pérez" }, undefined, { manual: true });
  assert.equal(directa.titulo, "Bahia del sur");
  assert.equal(directa.artista, "Ana Pérez");
  assert.equal(directa.segundos, 186);
  console.log("PASS Consulta manual por título y artista sin seleccionar un cover");

  const conEdicion = { ...cancion, collectionId: 123, trackNumber: 3, trackCount: 12, discNumber: 1, discCount: 2 };
  const manual = (fn) => fn({ title: base.title, artist: base.artist }, undefined, { manual: true });
  const detalle = await manual(consulta(conEdicion));
  assert.equal(detalle.fecha, "1999-01-14");
  assert.equal(detalle.numeroPista, "3/12");
  assert.equal(detalle.numeroDisco, "1/2");
  const ambiguo = await manual(consulta(conEdicion, { ...conEdicion, collectionId: 456, trackNumber: 8 }));
  assert.equal(ambiguo.fecha, undefined);
  assert.equal(ambiguo.numeroPista, undefined);
  const invalido = await manual(consulta({ ...conEdicion, trackNumber: 99, releaseDate: "1999-02-31T00:00:00Z" }));
  assert.equal(invalido.fecha, undefined);
  assert.equal(invalido.numeroPista, undefined);
  const respuestas = [];
  const fetchOriginal = globalThis.fetch;
  try {
    globalThis.fetch = async () => responder(conEdicion);
    await manejarFicha("!ficha Ana Pérez | Bahía del Sur", "prueba", { async sendMessage(_from, data) { respuestas.push(data.text); } });
    assert.match(respuestas[0], /Fecha de esta edición: 1999-01-14\nPista: 3\/12\nDisco: 1\/2/u);
    assert.doesNotMatch(respuestas[0], /Año de esta edición|https?:|no transmitir/u);
  } finally { globalThis.fetch = fetchOriginal; }
  console.log("PASS !ficha muestra fecha, pista y disco solo de una edición coherente");

  const porId = crearCatalogoCancion({ habilitado: () => true, fetchFn: async (url) => {
    assert.equal(url.pathname, "/lookup");
    assert.equal(url.searchParams.get("id"), "1847491295");
    return responder({ ...conEdicion, trackId: 1847491295, trackName: "444 (Remix)", artistName: "Yan Block, De La Rose, Hades66 & Ñengo Flow" });
  } });
  assert.equal((await porId({ title: "444 remix", artist: "Jam Block" }, undefined, { manual: true })).numeroPista, "3/12");
  console.log("PASS 444 (Remix) consulta el identificador oficial aunque falle la búsqueda por texto");

  const fallback = crearCatalogoCancion({ habilitado: () => true, fetchFn: async (url, opts) => {
    assert.equal(opts.redirect, "error");
    if (url.hostname === "itunes.apple.com") return new Response(null, { status: 503 });
    assert.equal(url.hostname, "musicbrainz.org");
    assert.equal(url.searchParams.get("query"), 'recording:"Bahía del Sur" AND artist:"Ana Pérez"');
    return Response.json({ recordings: [{ title: base.title, "artist-credit": [{ name: "Ana Pérez" }],
      length: 186000, "first-release-date": "1999-01-14", lyrics: "no incluir" }] });
  } });
  const fichaRespaldo = await fallback(base, undefined, { manual: true });
  assert.deepEqual(fichaRespaldo, { titulo: base.title, artista: "Ana Pérez", segundos: 186, anio: "1999", fuente: "MusicBrainz" });
  console.log("PASS Caída de iTunes ofrece datos verificados de MusicBrainz sin letra");

  for (const [artist, title, esperado] of [
    ["Hades", "La Noche Más Linda del Mundo", "LNMLDM"], ["Jam Block", "444 remix", "444 (Remix)"]
  ]) {
    const c = crearCatalogoCancion({ habilitado: () => true, fetchFn: async () => new Response(null, { status: 403 }) });
    assert.equal((await c({ artist, title }, undefined, { manual: true })).titulo, esperado);
  }
  console.log("PASS Los dos ejemplos reales tienen ficha verificada aunque fallen ambos proveedores");

}
main().catch((e) => { console.error("FAIL " + e.stack); process.exitCode = 1; });
