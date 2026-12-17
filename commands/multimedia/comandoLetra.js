"use strict";

const { consultarCatalogoCancion, resolverAliasManual } = require("./catalogoCancion");
const { buscarLetraLocal } = require("./letrasLocales");
const { validarUrlMedia } = require("./utils");

const USO = "📝 *Buscar letra*\n• !letra Artista | Canción\n• !letra lrc Artista | Canción\nTambién puedes usar el enlace de un video de YouTube en lugar del artista y el título.";

function fichaTexto(datos) {
  const limpiar = (v) => String(v).replace(/[*_~`]/gu, "");
  const lineas = ["🎵 " + limpiar(datos.titulo), "Artista: " + limpiar(datos.artista)];
  if (datos.album) lineas.push("Álbum: " + limpiar(datos.album));
  if (datos.genero) lineas.push("Género: " + limpiar(datos.genero));
  if (datos.fecha) lineas.push("Fecha de esta edición: " + datos.fecha);
  if (datos.numeroPista) lineas.push("Pista: " + datos.numeroPista);
  if (datos.numeroDisco) lineas.push("Disco: " + datos.numeroDisco);
  if (!datos.fecha && datos.anio) lineas.push((datos.fuente === "MusicBrainz" ? "Año del primer lanzamiento: " : "Año de esta edición: ") + datos.anio);
  if (datos.segundos) lineas.push("Duración: " +
    Math.floor(datos.segundos / 60) + ":" + String(datos.segundos % 60).padStart(2, "0"));
  lineas.push("Fuente: " + (datos.fuente || "iTunes"));
  return lineas.join("\n");
}

async function manejarFicha(texto, from, sock) {
  const partes = texto.replace(/^!ficha\b/iu, "").trim().split("|").map((p) => p.trim());
  const send = (text) => sock.sendMessage(from, { text });
  if (partes.length !== 2 || partes.some((p) => !p || p.length > 120 || /[\p{C}\u2028\u2029]/u.test(p))) {
    return send("🎵 Usa *!ficha Artista | Canción*. Nexa busca datos en iTunes o MusicBrainz, sin descargar la canción.");
  }
  if (/^(?:0|off|false)$/iu.test(process.env.NEXA_MUSIC_CATALOG || "")) {
    return send("ℹ️ La consulta a catálogos de música está desactivada.");
  }
  const datos = await consultarCatalogoCancion({ artist: partes[0], title: partes[1] }, undefined, { manual: true });
  return send(datos ? fichaTexto(datos) : "🔎 No encontré una ficha verificable en iTunes ni MusicBrainz. Revisa el título y el artista o vuelve a intentar en unos segundos.");
}

function prepararBusquedaLetra(ficha) {
  const { artist, title } = resolverAliasManual(ficha);
  const consulta = artist && title
    ? [artist, title, "letra"].join(" ")
    : /^[A-Za-z0-9_-]{11}$/.test(ficha.idVideo || "") ? "letra YouTube " + ficha.idVideo : "";
  if (!consulta) return "";
  const url = new URL("https://www.google.com/search");
  url.searchParams.set("q", consulta);
  return url.href;
}

async function manejarLetra(texto, from, sock) {
  const send = (text) => sock.sendMessage(from, { text, linkPreview: null });
  const entrada = texto.replace(/^!letra(?:s)?\b/iu, "").trim();
  if (!entrada || entrada.length > 360 || /[\p{C}\u2028\u2029]/u.test(entrada)) return send(USO);
  // «lrc» es una opción, no una coincidencia parcial con el nombre del artista.
  const prefijo = /^lrc\s+(?=\S)/iu.exec(entrada);
  const lrc = Boolean(prefijo && !/^lrc\s*\|/iu.test(entrada));
  const consulta = lrc ? entrada.slice(prefijo[0].length) : entrada;
  let ficha;
  if (/^https?:\/\//iu.test(consulta)) {
    try {
      const url = new URL(validarUrlMedia(consulta));
      ficha = { idVideo: url.hostname === "youtu.be" ? url.pathname.slice(1) : url.searchParams.get("v") };
    } catch {
      return send("⚠️ Usa el enlace de un solo video de YouTube o escribe *!letra Artista | Canción*.");
    }
  } else {
    const partes = consulta.split("|").map((parte) => parte.trim());
    if (partes.length !== 2 || partes.some((parte) => !parte || parte.length > 120)) return send(USO);
    ficha = { artist: partes[0], title: partes[1] };
  }
  const cancion = process.env.NEXA_LYRICS_FILE &&
    buscarLetraLocal(ficha, { incluirFicha: true, consultaManual: true });
  if (!cancion) {
    const aviso = process.env.NEXA_LYRICS_FILE
      ? "🔎 Nexa no encontró una letra autorizada para esta versión."
      : "📝 Nexa todavía no tiene un catálogo de letras configurado.";
    const enlace = prepararBusquedaLetra(ficha);
    const ajuste = ficha.idVideo ? "\nPara afinar la búsqueda, usa *!letra Artista | Canción*." : "";
    return send(aviso + (enlace ? "\n\nBuscar la letra en Google (resultado no verificado):\n" + enlace + ajuste : ajuste));
  }
  if (!lrc) return send(`📝 ${cancion.titulo} · ${cancion.artista}\n\n${cancion.letra}`);
  if (!cancion.lrc) return send("🕒 Esta canción tiene letra en texto, pero no tiempos sincronizados. Usa *!letra* sin `lrc` para verla aquí.");
  return sock.sendMessage(from, {
    document: Buffer.from(cancion.lrc + "\n", "utf8"),
    mimetype: "text/plain",
    fileName: "letra.lrc",
  });
}

module.exports = { manejarLetra, manejarFicha };
