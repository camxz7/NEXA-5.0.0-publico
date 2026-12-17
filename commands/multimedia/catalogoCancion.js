"use strict";

const ENDPOINT = "https://itunes.apple.com/search";
const TIEMPO_MS = 3200;
const ENTRE_CONSULTAS_MS = 3300;
const MAX_BYTES = 96 * 1024;
const LIMITE = 12;

const normalizar = (v) => (typeof v === "string" ? v.normalize("NFKD").toLowerCase()
  .replace(/\p{M}/gu, "").replace(/[\p{P}\p{Z}]+/gu, " ").trim() : "");
const ALIAS_MANUALES = new Map([
  ["hades|la noche mas linda del mundo", { artist: "Hades66", title: "LNMLDM" }],
  ["hades 66|la noche mas linda del mundo", { artist: "Hades66", title: "LNMLDM" }],
  ["hades66|la noche mas linda del mundo", { artist: "Hades66", title: "LNMLDM" }],
  ["hades|lnmldm", { artist: "Hades66", title: "LNMLDM" }],
  ["hades 66|lnmldm", { artist: "Hades66", title: "LNMLDM" }],
  ["jam block|444 remix", { artist: "Yan Block", title: "444 (Remix)" }],
]);

function resolverAliasManual(ficha) {
  const alias = ALIAS_MANUALES.get(normalizar(ficha.artist) + "|" + normalizar(ficha.title));
  return alias ? { ...alias } : ficha;
}

// Datos públicos verificados de las dos grabaciones; nunca sirven como fuente de letras.
const ID_ITUNES_VERIFICADOS = new Map([["yan block|444 remix", "1847491295"]]);
const FICHAS_VERIFICADAS = new Map([
  ["hades66|lnmldm", { titulo: "LNMLDM", artista: "Hades66", anio: "2026", fecha: "2026-12-03", fuente: "Audiomack (publicación del artista)" }],
  ["yan block|444 remix", { titulo: "444 (Remix)", artista: "Yan Block, De La Rose, Hades66 y Ñengo Flow",
    album: "444 (Remix) - Single", anio: "2025", fecha: "2025-10-31", numeroPista: "1/1", numeroDisco: "1/1", fuente: "Apple Music (ficha verificada)" }],
]);
const apto = (v) => typeof v === "string" && v.length > 0 && v.length <= 120 &&
  !/(?:https?:|www\.|@|[\p{C}\u2028\u2029])/iu.test(v) && Boolean(normalizar(v));

async function leerRespuesta(respuesta) {
  if (!respuesta.ok || Number(respuesta.headers.get("content-length")) > MAX_BYTES) {
    void respuesta.body?.cancel().catch(() => {});
    return null;
  }
  const lector = respuesta.body?.getReader();
  if (!lector) return null;
  let total = 0;
  const buffers = [];
  try {
    while (true) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) return null;
      buffers.push(value);
    }
    return JSON.parse(Buffer.concat(buffers, total).toString("utf8"));
  } finally {
    void lector.cancel().catch(() => {});
  }
}

function valorComun(coincidencias, elegir) {
  const valores = coincidencias.map(elegir);
  if (!apto(valores[0])) return "";
  return valores.every((v) => apto(v) && normalizar(v) === normalizar(valores[0]))
    ? valores[0] : "";
}

function detalleEdicion(coincidencias) {
  const mismaEdicion = coincidencias.length === 1 ||
    (Number.isSafeInteger(coincidencias[0].collectionId) && coincidencias[0].collectionId > 0 &&
      coincidencias.every((p) => p.collectionId === coincidencias[0].collectionId));
  if (!mismaEdicion) return {};
  const enteroComun = (campo) => {
    const n = coincidencias[0][campo];
    return Number.isInteger(n) && n > 0 && n <= 999 && coincidencias.every((p) => p[campo] === n) ? n : undefined;
  };
  const fecha = valorComun(coincidencias, (pista) => {
    const valor = typeof pista.releaseDate === "string" && /^\d{4}-\d{2}-\d{2}(?=T|$)/u.exec(pista.releaseDate)?.[0];
    if (!valor) return "";
    const d = new Date(valor + "T00:00:00Z");
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === valor ? valor : "";
  });
  const pista = enteroComun("trackNumber"), totalPistas = enteroComun("trackCount");
  const disco = enteroComun("discNumber"), totalDiscos = enteroComun("discCount");
  const posicion = (numero, total) => numero && (!total || numero <= total) ? (total ? numero + "/" + total : String(numero)) : "";
  const numeroPista = posicion(pista, totalPistas);
  const numeroDisco = posicion(disco, totalDiscos);
  return { ...(fecha ? { fecha } : {}), ...(numeroPista ? { numeroPista } : {}), ...(numeroDisco ? { numeroDisco } : {}) };
}

function seleccionarFicha(json, ficha, manual) {
  if (!Array.isArray(json?.results)) return null;
  const titulo = normalizar(ficha.title);
  const artista = normalizar(ficha.artist);
  const album = ficha.album ? normalizar(ficha.album) : "";
  const coincidencias = json.results.slice(0, LIMITE).filter((pista) =>
    pista?.wrapperType === "track" && pista.kind === "song" &&
    normalizar(pista.trackName) === titulo && apto(pista.artistName) &&
    (normalizar(pista.artistName) === artista ||
      (manual && pista.artistName.split(/\s*(?:,|&|·)\s*/u).some((v) => normalizar(v) === artista))) &&
    (manual || (Number.isFinite(pista.trackTimeMillis) && Math.abs(pista.trackTimeMillis / 1000 - ficha.duration) <= 4)) &&
    (!album || normalizar(pista.collectionName) === album));
  if (!coincidencias.length) return null;
  // Cuando hay varias ediciones, no inferir álbum, género o fecha que difieran.
  const datos = {
    album: album ? "" : valorComun(coincidencias, (pista) => pista.collectionName),
    genero: valorComun(coincidencias, (pista) => pista.primaryGenreName),
    anio: valorComun(coincidencias, (pista) => typeof pista.releaseDate === "string" ?
      /^\d{4}(?=-\d{2}-\d{2}(?:T|$))/.exec(pista.releaseDate)?.[0] : undefined),
  };
  if (manual) {
    const titulo = valorComun(coincidencias, (pista) => pista.trackName);
    const artista = valorComun(coincidencias, (pista) => pista.artistName);
    if (!titulo || !artista) return null;
    const minutos = coincidencias.map((p) => Math.round(p.trackTimeMillis / 1000));
    const segundos = Number.isSafeInteger(minutos[0]) && minutos[0] > 0 &&
      minutos.every((v) => v === minutos[0]) ? minutos[0] : undefined;
    return { titulo, artista, ...datos, segundos, ...detalleEdicion(coincidencias) };
  }
  return datos.album || datos.genero || datos.anio ? datos : null;
}

function buscarMusicBrainz(ficha, fetchFn, tiempo) {
  const url = new URL("https://musicbrainz.org/ws/2/recording/");
  const frase = (v) => '"' + v.replace(/[\\"]/gu, "\\$&") + '"';
  url.search = new URLSearchParams({ query: "recording:" + frase(ficha.title) +
    " AND artist:" + frase(ficha.artist), fmt: "json", limit: String(LIMITE) });
  return consultarJson(url, fetchFn, tiempo, {
    Accept: "application/json",
    "User-Agent": "Nexa/5.0 (Nexa/5.0)",
  }).then((json) => {
    if (!Array.isArray(json?.recordings)) return null;
    const titulo = normalizar(ficha.title);
    const artista = normalizar(ficha.artist);
    const candidatas = json.recordings.slice(0, LIMITE).flatMap((r) => {
      if (!apto(r?.title) || normalizar(r.title) !== titulo || !Array.isArray(r["artist-credit"])) return [];
      const creditos = r["artist-credit"].slice(0, 10).map((c) => c?.name || c?.artist?.name);
      if (!creditos.length || creditos.some((c) => !apto(c)) ||
          !(creditos.some((c) => normalizar(c) === artista) || normalizar(creditos.join(" ")) === artista)) return [];
      const registro = creditos.join(", ");
      if (!apto(registro)) return [];
      return [{ titulo: r.title, artista: registro, fecha: r["first-release-date"], duracion: Math.round(r.length / 1000) }];
    });
    const confirmado = valorComun(candidatas, (r) => r.titulo);
    const creditos = valorComun(candidatas, (r) => r.artista);
    if (!confirmado || !creditos) return null;
    const anio = valorComun(candidatas, (r) => typeof r.fecha === "string" ? /^\d{4}(?=$|-)/u.exec(r.fecha)?.[0] : "");
    const duracion = candidatas[0].duracion;
    const segundos = Number.isSafeInteger(duracion) && duracion > 0 &&
      candidatas.every((r) => r.duracion === duracion) ? duracion : undefined;
    return { titulo: confirmado, artista: creditos, anio, segundos, fuente: "MusicBrainz" };
  });
}

async function consultarJson(url, fetchFn, tiempo, headers) {
  const control = new AbortController();
  let temporizador;
  try {
    const limite = new Promise((resolve) => {
      temporizador = setTimeout(() => { control.abort(); resolve(null); }, tiempo);
    });
    const consulta = Promise.resolve(fetchFn(url, { signal: control.signal, redirect: "error", headers }))
      .then(leerRespuesta);
    return await Promise.race([consulta, limite]);
  } catch {
    return null;
  } finally {
    clearTimeout(temporizador);
    control.abort();
  }
}

function crearCatalogoCancion({
  fetchFn = (...args) => globalThis.fetch(...args), ahora = Date.now, tiempo = TIEMPO_MS,
  habilitado = () => !/^(?:0|off|false)$/i.test(process.env.NEXA_MUSIC_CATALOG || ""),
} = {}) {
  let proximaConsulta = 0;
  let activo = false;
  return async (ficha, local, { manual = false } = {}) => {
    if (!apto(ficha?.title) || !apto(ficha?.artist) ||
        (!manual && (ficha.musicaPublica !== true || !Number.isFinite(ficha.duration) || ficha.duration <= 0)) ||
        (ficha.album && !apto(ficha.album)) || (local?.titulo && local?.artista && local?.album) ||
        !habilitado() || typeof fetchFn !== "function") return null;
    if (manual) ficha = resolverAliasManual(ficha);
    const inicio = ahora();
    const clave = manual ? normalizar(ficha.artist) + "|" + normalizar(ficha.title) : "";
    const idItunes = ID_ITUNES_VERIFICADOS.get(clave);
    const verificada = FICHAS_VERIFICADAS.get(clave);
    if (activo || inicio < proximaConsulta) return verificada ?? null;
    activo = true;
    proximaConsulta = inicio + ENTRE_CONSULTAS_MS;
    try {
      const url = new URL(idItunes ? "/lookup" : ENDPOINT, ENDPOINT);
      url.search = new URLSearchParams(idItunes ? { id: idItunes, country: "CO" } : {
        term: ficha.artist + " " + ficha.title, country: "CO", media: "music", entity: "song", limit: String(LIMITE),
      });
      const json = await consultarJson(url, fetchFn, tiempo, { Accept: "application/json" });
      const datos = seleccionarFicha(idItunes && Array.isArray(json?.results) ? {
        results: json.results.filter((r) => String(r?.trackId) === idItunes),
      } : json, ficha, manual);
      if (datos || !manual) return datos;
      return (await buscarMusicBrainz(ficha, fetchFn, 2200)) ?? verificada ?? null;
    } finally {
      activo = false;
    }
  };
}

module.exports = { crearCatalogoCancion, resolverAliasManual, consultarCatalogoCancion: crearCatalogoCancion() };
