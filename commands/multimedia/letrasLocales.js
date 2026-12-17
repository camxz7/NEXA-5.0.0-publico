"use strict";

const fs = require("node:fs");
const MAX_ARCHIVO = 256 * 1024;
const MAX_CANCIONES = 200;
const MAX_LETRA = 3600;
const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
const LICENCIAS = new Set(["propia", "dominio-publico", "autorizada"]);

const normalizar = (v) => typeof v === "string"
  ? v.normalize("NFKC").toLocaleLowerCase("es").replace(/\s+/gu, " ").trim() : "";
const claveValida = (v) => typeof v === "string" && v.length <= 120 &&
  !/[\p{C}\u2028\u2029]/u.test(v) && Boolean(normalizar(v));

function validarLrc(valor, duracion) {
  if (typeof valor !== "string" || valor.length > 7200) return undefined;
  const texto = valor.replace(/\r\n?/g, "\n").trim();
  const lineas = texto.split("\n");
  if (!texto || lineas.length > 200 || /(?:https?:\/\/|www\.)/iu.test(texto) ||
      /[\p{C}\u2028\u2029]/u.test(texto.replace(/\n/g, ""))) return undefined;
  let previo = -1;
  for (const linea of lineas) {
    const partes = /^\[(\d{2,3}):([0-5]\d)\.(\d{2,3})\]([^\[\]]*)$/u.exec(linea);
    if (!partes) return undefined;
    const tiempo = Number(partes[1]) * 60 + Number(partes[2]) + Number("0." + partes[3]);
    if (tiempo < previo || tiempo > duracion + 3) return undefined;
    previo = tiempo;
  }
  return texto;
}

function leerLetras(archivo) {
  if (!archivo) return [];
  let fd;
  try {
    // Leer como máximo un archivo normal acotado; no aceptar tuberías ni dispositivos.
    const { O_RDONLY, O_NONBLOCK } = fs.constants;
    fd = fs.openSync(archivo, O_RDONLY | (O_NONBLOCK || 0));
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size < 1 || stat.size > MAX_ARCHIVO) return [];
    const buffer = Buffer.alloc(MAX_ARCHIVO + 1);
    let usados = 0;
    while (usados < buffer.length) {
      const n = fs.readSync(fd, buffer, usados, buffer.length - usados, null);
      if (!n) break;
      usados += n;
    }
    if (usados > MAX_ARCHIVO) return [];
    const lista = JSON.parse(buffer.toString("utf8", 0, usados).replace(/^\uFEFF/, ""));
    if (!Array.isArray(lista) || lista.length > MAX_CANCIONES) return [];
    return lista.flatMap((item) => {
      if (!item || !LICENCIAS.has(item.licencia) ||
          !claveValida(item.titulo) || !claveValida(item.artista) ||
          !Number.isFinite(item.duracion) || item.duracion <= 0 ||
          (item.album !== undefined && !claveValida(item.album)) ||
          (item.idVideo !== undefined && (typeof item.idVideo !== "string" || !ID_YOUTUBE.test(item.idVideo))) ||
          typeof item.letra !== "string" || item.letra.length > MAX_LETRA) return [];
      const letra = item.letra.replace(/\r\n?/g, "\n").replace(/\t/g, " ").trim();
      if (!letra || /(?:https?:\/\/|www\.)/iu.test(letra) ||
          /[\p{C}\u2028\u2029]/u.test(letra.replace(/\n/g, ""))) return [];
      const lrc = validarLrc(item.lrc, item.duracion);
      return [{ titulo: normalizar(item.titulo), artista: normalizar(item.artista),
        album: normalizar(item.album), duracion: item.duracion, idVideo: item.idVideo, letra,
        ficha: { titulo: item.titulo, artista: item.artista, album: item.album, letra,
          ...(lrc ? { lrc } : {}) } }];
    });
  } catch {
    // Los detalles y el contenido del archivo nunca se registran ni se envían.
    return [];
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch {}
  }
}

function crearLetrasLocales({ ruta = () => process.env.NEXA_LYRICS_FILE } = {}) {
  let archivoActual;
  let catalogo = [];
  return (ficha, { incluirFicha = false, consultaManual = false } = {}) => {
    const titulo = normalizar(ficha?.title);
    const artista = normalizar(ficha?.artist);
    const album = normalizar(ficha?.album);
    const id = typeof ficha?.idVideo === "string" && ID_YOUTUBE.test(ficha.idVideo) ? ficha.idVideo : "";
    const tieneMetadatos = titulo && artista && Number.isFinite(ficha.duration) && ficha.duration > 0;
    if (!id && !tieneMetadatos && !(consultaManual && titulo && artista)) return null;
    const archivo = ruta();
    if (archivo !== archivoActual) {
      catalogo = leerLetras(archivo);
      archivoActual = archivo;
    }
    const exactas = id ? catalogo.filter((r) => r.idVideo === id) : [];
    const coincidencias = consultaManual ? (id ? exactas :
      catalogo.filter((r) => r.titulo === titulo && r.artista === artista)) :
      exactas.length ? exactas : !tieneMetadatos ? [] :
      catalogo.filter((r) => !r.idVideo && r.titulo === titulo && r.artista === artista &&
        Math.abs(r.duracion - ficha.duration) <= 3 && (!r.album || !album || r.album === album));
    if (coincidencias.length !== 1) return null;
    return incluirFicha ? coincidencias[0].ficha : coincidencias[0].letra;
  };
}

module.exports = { crearLetrasLocales, buscarLetraLocal: crearLetrasLocales() };
