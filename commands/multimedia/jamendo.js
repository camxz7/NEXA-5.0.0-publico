"use strict";

const logger = require("../../utils/logger");
const { informarFalloComando } = require("../../utils/errores");
const { comprobarAbierto } = require("../../utils/procesosMultimedia");

const MAX_AUDIO = 8 * 1024 * 1024;
const MAX_JSON = 256 * 1024;
const MAX_SEGUNDOS = 600;
const MAX_BUSQUEDA = 12;
const HOST_AUDIO = /^prod-\d{1,2}\.storage\.jamendo\.com$/u;
const LICENCIA_CC = /^\/licenses\/(by|by-sa|by-nc|by-nc-sa)\/(3\.0|4\.0)\/?$/u;
const ID = /^[1-9]\d{0,9}$/u;
const fallo = (codigo) => Object.assign(new Error(codigo), { code: codigo });

const normalizar = (s) => s.normalize("NFC").toLocaleLowerCase("es").replace(/\s+/gu, " ").trim();
const textoSeguro = (s) => typeof s === "string" && s.trim() && s.length <= 120 &&
  !/[\p{C}\u2028\u2029]/u.test(s) && !/(?:https?:\/\/|www\.)/iu.test(s);
const mostrar = (s) => s.replace(/[*_~`@]/g, "").trim();

function parsearConsulta(texto) {
  const entrada = texto.replace(/^!jamendo\b/iu, "").trim();
  if (!entrada || entrada.length > 245 || /[\p{C}\u2028\u2029]/u.test(entrada)) return null;
  if (/^https:\/\//iu.test(entrada)) {
    try {
      const url = new URL(entrada);
      if (url.protocol !== "https:" || url.username || url.password || url.port ||
        !["jamendo.com", "www.jamendo.com"].includes(url.hostname)) return null;
      const id = /^\/track\/([1-9]\d{0,9})(?:\/[a-z\d_-]+)?\/?$/iu.exec(url.pathname)?.[1];
      return id ? { id } : null;
    } catch { return null; }
  }
  const partes = entrada.split("|").map((s) => s.trim());
  return partes.length === 2 && partes.every(textoSeguro)
    ? { artista: partes[0], titulo: partes[1] } : null;
}

function licenciaPermitida(s) {
  try {
    const url = new URL(s);
    const m = LICENCIA_CC.exec(url.pathname);
    if (!m || !["http:", "https:"].includes(url.protocol) ||
      !["creativecommons.org", "www.creativecommons.org"].includes(url.hostname) ||
      url.username || url.password || url.port || url.search || url.hash) return null;
    return { nombre: "CC " + m[1].toUpperCase() + " " + m[2],
      url: `https://creativecommons.org/licenses/${m[1]}/${m[2]}/` };
  } catch { return null; }
}

function urlDescarga(s, id) {
  try {
    const url = new URL(s);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash ||
      !HOST_AUDIO.test(url.hostname) || !ID.test(id) ||
      !new RegExp(`^/download/track/${id}/mp31/?$`, "u").test(url.pathname)) return null;
    return url;
  } catch { return null; }
}

async function bytesAcotados(res, maximo) {
  const n = res.headers.get("content-length");
  if ((n !== null && (!/^\d+$/u.test(n) || Number(n) > maximo)) || !res.body) {
    await res.body?.cancel().catch(() => {});
    throw fallo("JAMENDO_TAMANO");
  }
  const lectura = res.body.getReader();
  const bloques = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await lectura.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximo) throw fallo("JAMENDO_TAMANO");
      bloques.push(value);
    }
    if (!total) throw fallo("JAMENDO_RESPUESTA");
    return Buffer.concat(bloques, total);
  } finally {
    await lectura.cancel().catch(() => {});
    lectura.releaseLock();
  }
}

function pareceMp3(bytes) {
  let desplazamiento = 0;
  if (bytes.subarray(0, 3).toString("ascii") === "ID3") {
    if (bytes.length < 14 || bytes[3] < 2 || bytes[3] > 4 ||
      [...bytes.subarray(6, 10)].some((n) => n > 127)) return false;
    desplazamiento = 10 + bytes.subarray(6, 10).reduce((n, b) => (n << 7) | b, 0);
    if (bytes[3] === 4 && (bytes[5] & 0x10)) desplazamiento += 10;
  }
  if (desplazamiento + 4 > bytes.length) return false;
  const [a, b, c] = bytes.subarray(desplazamiento, desplazamiento + 3);
  const bitrate = c >> 4;
  return a === 0xff && (b & 0xe0) === 0xe0 && (b & 0x18) !== 0x08 &&
    (b & 0x06) === 0x02 && bitrate > 0 && bitrate < 15 && (c & 0x0c) !== 0x0c;
}

async function pedir(fetchFn, url, signal, aceptar) {
  // No se sigue ninguna redirección; el endpoint de audio se valida por separado.
  const res = await fetchFn(url, { redirect: "error", signal, headers: { accept: aceptar } });
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw fallo(res.status === 429 ? "JAMENDO_LIMITE" : "JAMENDO_PROVEEDOR");
  }
  return res;
}

function crearJamendo({ fetchFn = (...args) => globalThis.fetch(...args), ahora = Date.now,
  configuracion = () => ({ modo: process.env.NEXA_JAMENDO_NONCOMMERCIAL, id: process.env.JAMENDO_CLIENT_ID }) } = {}) {
  let ocupado = false;
  let siguiente = 0;
  const obtenerClave = () => {
    const { modo, id } = configuracion();
    const clave = typeof id === "string" ? id.trim() : "";
    return modo === "1" && /^[a-z0-9_-]{4,64}$/iu.test(clave) && clave !== "709fa152" ? clave : "";
  };
  return {
    disponible: () => Boolean(obtenerClave()),
    async ejecutar(consulta, entregar) {
      const clave = obtenerClave();
      if (!clave) throw fallo("JAMENDO_CONFIG");
      if (ocupado || ahora() < siguiente) throw fallo("JAMENDO_LIMITE");
      comprobarAbierto();
      ocupado = true;
      const signal = AbortSignal.timeout(18000);
      try {
        const url = new URL("https://api.jamendo.com/v3.0/tracks/");
        url.searchParams.set("client_id", clave);
        url.searchParams.set("format", "json");
        url.searchParams.set("type", "single albumtrack");
        url.searchParams.set("audiodlformat", "mp31");
        url.searchParams.set("limit", consulta.id ? "2" : String(MAX_BUSQUEDA));
        if (consulta.id) url.searchParams.set("id", consulta.id);
        else {
          url.searchParams.set("name", consulta.titulo);
          url.searchParams.set("artist_name", consulta.artista);
        }
        const res = await pedir(fetchFn, url, signal, "application/json");
        if (!/^application\/json(?:\s*;|$)/iu.test(res.headers.get("content-type") ?? "")) {
          await res.body?.cancel().catch(() => {});
          throw fallo("JAMENDO_RESPUESTA");
        }
        let payload;
        const bytes = await bytesAcotados(res, MAX_JSON);
        try { payload = JSON.parse(bytes.toString("utf8")); } catch { throw fallo("JAMENDO_RESPUESTA"); }
        if (payload?.headers?.status !== "success" || !Array.isArray(payload.results)) throw fallo("JAMENDO_PROVEEDOR");
        // Una página llena puede esconder otra versión con el mismo nombre: pedir la URL.
        if (!consulta.id && payload.results.length >= MAX_BUSQUEDA) throw fallo("JAMENDO_AMBIGUO");
        const resultados = payload.results.filter((p) => p && typeof p.id === "string" && ID.test(p.id) && textoSeguro(p.name) &&
          textoSeguro(p.artist_name) && (consulta.id ? p.id === consulta.id :
            normalizar(p.name) === normalizar(consulta.titulo) &&
            normalizar(p.artist_name) === normalizar(consulta.artista)));
        if (!resultados.length) throw fallo("JAMENDO_NO_ENCONTRADA");
        if (resultados.length !== 1) throw fallo("JAMENDO_AMBIGUO");
        const pista = resultados[0];
        const licencia = licenciaPermitida(pista.license_ccurl);
        if (pista.audiodownload_allowed !== true || !licencia) throw fallo("JAMENDO_PERMISO");
        if (!Number.isFinite(pista.duration) || pista.duration <= 0 || pista.duration > MAX_SEGUNDOS) {
          throw fallo("JAMENDO_TAMANO");
        }
        const descargar = urlDescarga(pista.audiodownload, pista.id);
        if (!descargar) throw fallo("JAMENDO_RESPUESTA");
        const audio = await pedir(fetchFn, descargar, signal, "audio/mpeg");
        const tipo = (audio.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
        const disposicion = audio.headers.get("content-disposition") ?? "";
        // El CDN oficial a veces declara text/html para adjuntos MP3.
        // Solo se acepta esa excepción con nombre de adjunto MP3 y trama de audio válida.
        const adjuntoMp3 = /^attachment;/iu.test(disposicion) && /filename\*?=[^;]*\.mp3(?:"|\s|;|$)/iu.test(disposicion);
        if (audio.status !== 200 || !(["audio/mpeg", "audio/mp3"].includes(tipo) ||
          (["application/octet-stream", "text/html"].includes(tipo) && adjuntoMp3))) {
          await audio.body?.cancel().catch(() => {});
          throw fallo("JAMENDO_RESPUESTA");
        }
        const mp3 = await bytesAcotados(audio, MAX_AUDIO);
        if (!pareceMp3(mp3)) throw fallo("JAMENDO_RESPUESTA");
        comprobarAbierto();
        await entregar({ mp3, titulo: mostrar(pista.name), artista: mostrar(pista.artist_name), licencia,
          enlace: `https://www.jamendo.com/track/${pista.id}` });
      } finally {
        ocupado = false;
        siguiente = ahora() + 3000;
      }
    },
  };
}

const servicio = crearJamendo();
const USO = "🎵 Usa *!jamendo Artista | Canción* o pega el enlace de una pista de Jamendo detrás del comando. Nexa solo envía grabaciones con descarga y licencia compatibles.";
const RESULTADOS = new Map([
  ["JAMENDO_CONFIG", ["entrada", "Jamendo aún no está habilitado en este Nexa. Las descargas de YouTube no se ven afectadas."]],
  ["JAMENDO_LIMITE", ["limite", "Jamendo está ocupado o limitó las solicitudes. Espera un momento y vuelve a intentar."]],
  ["JAMENDO_AMBIGUO", ["entrada", "Hay más de una coincidencia. Escribe *!jamendo* seguido del enlace de la pista exacta."]],
  ["JAMENDO_NO_ENCONTRADA", ["entrada", "No encontré una pista con ese título y artista exactos en Jamendo. No descargaré otra versión."]],
  ["JAMENDO_PERMISO", ["acceso", "La pista no tiene permiso de descarga y licencia compatible para compartirla aquí."]],
  ["JAMENDO_TAMANO", ["entrada", "El archivo supera los límites de Nexa o no pude verificar su duración."]],
]);

async function manejarJamendo({ text, from, sock, estado, cliente = servicio }) {
  const send = (text) => sock.sendMessage(from, { text });
  const consulta = parsearConsulta(text);
  if (!consulta) {
    void estado?.terminar(false, "entrada");
    await send(USO);
    return true;
  }
  let etapa = "extraccion";
  try {
    if (cliente.disponible()) void estado?.iniciar();
    await cliente.ejecutar(consulta, async ({ mp3, titulo, artista, licencia, enlace }) => {
      etapa = "entrega";
      // Atribución antes del audio: si WhatsApp rechaza los créditos, no se manda el archivo.
      await send(`🎵 ${titulo}\nArtista: ${artista}\nFuente: Jamendo\n${enlace}\nLicencia: ${licencia.nombre}\n${licencia.url}`);
      await sock.sendMessage(from, { audio: mp3, mimetype: "audio/mpeg", ptt: false });
    });
    logger.info("NEXA_MEDIA_ENTREGADA comando=!jamendo tipo=audio modo=jamendo");
    void estado?.terminar(true);
  } catch (err) {
    const respuesta = RESULTADOS.get(err?.code);
    void estado?.terminar(false, respuesta?.[0]);
    if (err?.code === "NEXA_MULTIMEDIA_CIERRE") return true;
    const ref = respuesta ? "" : " (ref " + informarFalloComando("!jamendo", etapa,
      fallo(etapa === "entrega" ? "JAMENDO_ENTREGA" :
        err?.code === "JAMENDO_RESPUESTA" ? "JAMENDO_RESPUESTA" : "JAMENDO_PROVEEDOR"), { proveedor: "Jamendo" }) + ")";
    await send((respuesta?.[1] ?? (etapa === "entrega" ? "No pude enviar el MP3 por WhatsApp." :
      "No pude descargar desde Jamendo. Intenta más tarde.")) + ref);
  }
  return true;
}

module.exports = { crearJamendo, manejarJamendo, parsearConsulta };
