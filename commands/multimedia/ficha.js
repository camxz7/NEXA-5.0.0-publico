"use strict";

const { limitarTexto } = require("./utils");

function campo(valor, limite = 120) {
  if (typeof valor !== "string") return "";
  // No permitir que campos del extractor inyecten líneas, menciones o marcas del bot.
  return limitarTexto(valor.replace(/[\p{C}\u2028\u2029]/gu, " ").replace(/[*_~`@]/g, ""), limite);
}

function fichaDesdeYoutube(info) {
  const artistas = Array.isArray(info.artists) ?
    [...new Set(info.artists.slice(0, 4).map((v) => campo(v, 45)).filter(Boolean))] : [];
  return {
    title: campo(info.track) || campo(info.title) || "Contenido descargado",
    artist: campo(artistas.join(", ")) || campo(info.artist),
    album: campo(info.album),
    canal: campo(info.channel) || campo(info.uploader),
    duration: info.duration,
  };
}

function mensajeFicha(datos, complemento, catalogo) {
  const local = typeof complemento === "object" && complemento;
  const letra = local ? local.letra : complemento;
  if (local) datos = {
    ...datos,
    title: campo(local.titulo) || datos.title,
    artist: datos.artist || campo(local.artista),
    album: datos.album || campo(local.album),
  };
  const lineas = ["✅ Descarga completada", `🎵 ${datos.title}`];
  if (datos.artist) lineas.push(`Artista: ${datos.artist}`);
  if (datos.canal && (!datos.artist || datos.canal.toLowerCase() !== datos.artist.toLowerCase())) lineas.push(`Canal: ${datos.canal}`);
  const albumCatalogo = campo(catalogo?.album);
  if (datos.album) lineas.push("Álbum: " + datos.album);
  else if (albumCatalogo) lineas.push("Álbum (iTunes): " + albumCatalogo);
  const genero = campo(catalogo?.genero);
  if (genero) lineas.push("Género (iTunes): " + genero);
  const anio = campo(catalogo?.anio, 4);
  if (/^\d{4}$/.test(anio)) lineas.push("Año de esta edición (iTunes): " + anio);
  if (Number.isFinite(datos.duration) && datos.duration > 0) {
    const segundos = Math.floor(datos.duration);
    lineas.push(`Duración: ${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`);
  }
  if (letra) lineas.push("", "📝 *Letra*", letra);
  return lineas.join("\n");
}

module.exports = { fichaDesdeYoutube, mensajeFicha };
