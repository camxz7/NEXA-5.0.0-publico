const { calcular } = require("../../utils/aritmetica");
const cfg = require("../../config/config");
const logger = require("../../utils/logger");
const { ffmpeg, ffmpegPath } = require("./ffmpeg");
const { comprobarAbierto } = require("../../utils/procesosMultimedia");
const { descargarMedia, limpiarDescarga } = require("./downloader");
const { mensajeFicha } = require("./ficha");
const { manejarJamendo } = require("./jamendo");
const { manejarLetra, manejarFicha } = require("./comandoLetra");
const { buscarLetraLocal } = require("./letrasLocales");
const { consultarCatalogoCancion } = require("./catalogoCancion");
const { avisarProceso } = require("../../utils/avisoProceso");
const { comprobarArchivoCookies } = require("./cookies");
const { manejarVoz } = require("./voz");
const { pistaInstalacion } = require("../../utils/plataforma");
const { ownerEnPrivado } = require("../../utils/operacionPrivada");
const { diagnosticoMultimedia, validarUrlMedia } = require("./utils");
const { informarFalloComando } = require("../../utils/errores");

function sanitizarExpresion(expr) {
  if (expr.length > 100 || (expr.match(/[+\-*/%]/g) || []).length > 20) return null;
  const porcentaje = expr.match(/^(-?\d+(?:\.\d+)?)\s*%\s*de\s*(-?\d+(?:\.\d+)?)$/i);
  if (porcentaje) return `(${porcentaje[1]} / 100) * (${porcentaje[2]})`;
  if (!/^[\d\s+\-*/%().]+$/.test(expr)) return null;
  if (/[/%*+\-]\s*[/%*+\-]/.test(expr.replace(/\s/g, ""))) return null;
  return expr.replace(/(\d+(?:\.\d+)?)%/g, "($1 / 100)");
}

function motivoReaccionDescarga(error) {
  switch (error?.code) {
    case "YTDLP_AUTENTICACION":
    case "YTDLP_COOKIES_SESION":
    case "YTDLP_HTTP_403":
      return "acceso";
    case "YTDLP_LIMITE":
    case "YTDLP_TAMANO_ESTIMADO":
    case "YTDLP_DURACION_MAX":
    case "YTDLP_DURACION_DESCONOCIDA":
      return "entrada";
    default:
      return undefined;
  }
}

function mensajeErrorDescarga(error, usarCookies) {
  switch (error?.code) {
    case "YTDLP_FORMATO":
      return "❌ No encontré ese formato para este video. Si pediste MP4, puedes probar *!video URL* para aceptar otro formato.";
    case "YTDLP_BIN_AUSENTE":
      return `❌ No se pudo descargar: no encuentro *yt-dlp* en este equipo.\nInstálalo con: ${pistaInstalacion("ytdlp")}`;
    case "YTDLP_AUTENTICACION":
      return usarCookies
        ? "❌ YouTube requiere una verificación o no aceptó la sesión configurada."
        : "❌ YouTube requiere autenticación o verificación. Esta descarga fue anónima. Si eres el Owner, revisa *!ytestado* en privado.";
    case "YTDLP_COOKIES_SESION":
      return "❌ La sesión de YouTube configurada ya no es válida. Revisa o renueva el archivo de cookies.";
    case "YTDLP_COOKIES_ARCHIVO":
    case "YTDLP_COOKIES_FORMATO":
      return "❌ No se pudo usar el archivo de cookies de YouTube. Revisa su formato y permisos.";
    case "YTDLP_COOKIES_TEMPORAL":
      return "❌ No se pudo preparar la copia temporal de las cookies de YouTube.";
    case "YTDLP_HTTP_403":
      return "❌ YouTube rechazó el acceso a la descarga (HTTP 403).";
    case "YTDLP_HTTP_429":
      return "❌ YouTube limitó temporalmente las solicitudes. Intenta más tarde.";
    case "YTDLP_RED":
      return "❌ Hubo un problema de red al contactar el servicio de descarga.";
    case "YTDLP_TIMEOUT":
      return "❌ La descarga superó el tiempo de espera.";
    case "YTDLP_LIMITE":
      return "❌ El archivo supera el límite de tamaño de Nexa. Prueba con un video más corto.";
    case "YTDLP_TAMANO_ESTIMADO":
      return "❌ El tamaño estimado del archivo supera el límite de Nexa. Prueba con un video más corto.";
    case "YTDLP_DURACION_MAX":
      return "❌ El video supera la duración permitida por Nexa.";
    case "YTDLP_DURACION_DESCONOCIDA":
      return "❌ No pude comprobar la duración del video. Prueba con otro enlace.";
    default:
      return "❌ No se pudo descargar el contenido.";
  }
}

async function manejar(t, text, msg, from, sender, sock, isOwner = false, estado) {
  const send = (txt) => sock.sendMessage(from, { text: txt });

  if (t === "!ytestado") {
    if (!await ownerEnPrivado(sock, from, sender, isOwner)) {
      await send("🔒 *!ytestado* es solo para el Owner en su chat privado. Usa *!soyowner* si necesitas verificar tu rol.");
      return true;
    }
    if (!cfg.YTDLP_COOKIES_FILE) {
      await send("ℹ️ Nexa no tiene configurada *YTDLP_COOKIES_FILE*. Por eso descarga en modo anónimo. En Render, guarda el archivo en *Secret Files* y apunta la variable a ese archivo.");
      return true;
    }
    try {
      comprobarArchivoCookies(cfg.YTDLP_COOKIES_FILE);
    } catch (error) {
      if (error?.code === "YTDLP_COOKIES_ARCHIVO") {
        await send("❌ Nexa no puede abrir el archivo de cookies. Comprueba que exista en *Secret Files*, que el nombre coincida y que Nexa tenga permiso de lectura.");
      } else if (error?.code === "YTDLP_COOKIES_FORMATO") {
        await send("❌ El archivo debe estar en texto Netscape, contener solo cookies de YouTube y pesar como máximo 1 MiB. No pegues las cookies en WhatsApp.");
      } else {
        const ref = informarFalloComando("!ytestado", "ejecucion", error);
        await send(`❌ No pude comprobar la configuración. (ref ${ref})`);
      }
      return true;
    }
    await send("✅ Archivo de YouTube legible y con formato Netscape válido. No contacté a YouTube: prueba *!yt* con un video que tengas permiso de descargar para comprobar la sesión.");
    return true;
  }

  if (/^!jamendo(?:\s|$)/iu.test(text)) return manejarJamendo({ text, from, sock, estado });

  if (/^!ficha(?:\s|$)/iu.test(text)) {
    await manejarFicha(text, from, sock);
    return true;
  }

  if (/^!letras?(?:\s|$)/iu.test(text)) {
    await manejarLetra(text, from, sock);
    return true;
  }

  if (/^!(?:yt|video|audio|mp3|mp4)(?:\s|$)/i.test(text)) {
    const comando = text.match(/^!(yt|video|audio|mp3|mp4)/i)?.[1].toLowerCase() || "yt";
    const tipo = ["audio", "mp3"].includes(comando) ? "audio" : "video";
    const url = text.replace(/^!(?:yt|video|audio|mp3|mp4)\s*/i, "").trim();
    if (!url) {
      void estado?.terminar(false, "entrada");
      await send(`❌ Uso: *!${comando} URL*\nEjemplo: !${comando} https://youtu.be/...`);
      return true;
    }

    let esSpotify = false;
    try { esSpotify = new URL(url).hostname === "open.spotify.com"; } catch {}
    if (esSpotify) {
      void estado?.terminar(false, "acceso");
      await send("ℹ️ Spotify no ofrece el archivo para descargar. Usa un enlace autorizado de YouTube o prueba *!jamendo Artista | Canción* si está habilitado.");
      return true;
    }
    let urlValidada;
    try {
      urlValidada = validarUrlMedia(url);
    } catch (error) {
      void estado?.terminar(false, "entrada");
      const ref = informarFalloComando("!" + comando, "ejecucion", error);
      const razon = {
        YTDLP_URL_PLAYLIST: "Copia el enlace individual del video, sin parámetros de playlist.",
        YTDLP_URL_HOST: "Ese enlace no es de YouTube. Copia el enlace de un video de YouTube.",
      }[error?.code] || "Pega una sola URL completa de un video de YouTube.";
      await send("❌ " + razon + " Usa *!" + comando + " URL*. (ref " + ref + ")");
      return true;
    }
    void estado?.iniciar();
    void avisarProceso(send, tipo === "audio" ? "🎵" : "🎬",
      tipo === "audio" ? "Preparando el audio" : "Preparando el video",
      "Te envío el archivo por aquí cuando esté listo.");
    let descarga;
    let usarCookies = false;
    try {
      usarCookies = Boolean(cfg.YTDLP_COOKIES_FILE) && await ownerEnPrivado(sock, from, sender, isOwner);
      descarga = await descargarMedia(urlValidada, { tipo, usarCookies, soloMp4: comando === "mp4" });
      comprobarAbierto();
      const ext = descarga.metadata.ext;
      const datosFicha = descarga.metadata;
      const letraVideo = tipo === "video" && buscarLetraLocal(datosFicha, { incluirFicha: true });
      const caption = tipo === "video"
        ? mensajeFicha(datosFicha, letraVideo ? { ...letraVideo, letra: undefined } : undefined) +
          (letraVideo ? "\n\n📝 Letra disponible en *!letra Artista | Canción*." : "")
        : undefined;
      const registrarEntrega = () => logger.info(`NEXA_MEDIA_ENTREGADA comando=!${comando} tipo=${tipo} modo=${usarCookies ? "cookies" : "anonimo"}`);
      if (tipo === "audio") {
        await sock.sendMessage(from, {
          audio: { url: descarga.filePath },
          mimetype: "audio/mpeg",
          ptt: false,
        });
        // Antes de enviar la ficha y la letra local, el temporal ya se puede borrar.
        limpiarDescarga(descarga);
        descarga = undefined;
        void estado?.terminar(true);
        registrarEntrega();
        try {
          const complemento = buscarLetraLocal(datosFicha, { incluirFicha: true });
          const catalogo = await consultarCatalogoCancion(datosFicha, complemento);
          await send(mensajeFicha(datosFicha, complemento, catalogo));
        }
        catch (error) { informarFalloComando(`!${comando}`, "entrega", error); }
      } else if (["mp4", "m4v", "mov", "webm"].includes(ext)) {
        await sock.sendMessage(from, {
          video: { url: descarga.filePath },
          mimetype: ext === "mp4" ? "video/mp4" : `video/${ext}`,
          caption,
        });
      } else {
        await sock.sendMessage(from, {
          document: { url: descarga.filePath },
          mimetype: "application/octet-stream",
          fileName: `nexa-${descarga.metadata.id || "descarga"}.${ext || "bin"}`,
          caption,
        });
      }
      if (tipo !== "audio") {
        void estado?.terminar(true);
        registrarEntrega();
      }
    } catch (error) {
      void estado?.terminar(false, motivoReaccionDescarga(error));
      if (error?.code === "NEXA_MULTIMEDIA_CIERRE") return true;
      if (descarga) logger.error(`Error de multimedia (${tipo}) etapa=entrega ${diagnosticoMultimedia(error)}`);
      const ref = informarFalloComando(`!${comando}`, descarga ? "entrega" : "extraccion", error);
      const aviso = descarga ? "❌ No se pudo enviar el archivo descargado." : mensajeErrorDescarga(error, usarCookies);
      await send(`${aviso} (ref ${ref})`);
    } finally {
      limpiarDescarga(descarga);
    }
    return true;
  }

  // !voz texto | !voz nombre texto | !voces — notas de voz locales. Ver voz.js.
  if (/^!voz(?=$|[\s:])/i.test(text.trim()) || /^!voces$/i.test(text.trim())) {
    return manejarVoz({ text, from, sock, estado });
  }

  if (t.startsWith("!calcular:")) {
    const expr = text.replace(/^!calcular:/i, "").trim();
    if (!expr) {
      return send("❌ Uso: *!calcular: expresión*\nEjemplos:\n• !calcular: (25 * 4) + 10\n• !calcular: 15% de 3500\n• !calcular: 1500 / 3");
    }

    try {
      const limpia = sanitizarExpresion(expr);
      if (!limpia) {
        return send("❌ Expresión no válida. Usa solo números, operadores básicos, paréntesis y el formato «X% de Y».");
      }

      const resultado = calcular(limpia);

      let formateado;
      if (Math.abs(resultado) >= 1e10 || (Math.abs(resultado) < 1e-5 && resultado !== 0)) {
        formateado = resultado.toExponential(6);
      } else {
        formateado = Number(resultado.toFixed(10)).toString();
      }
      await send(`🔢 *${expr}* = *${formateado}*`);
    } catch {
      await send("❌ No pude calcular la expresión. Verifica que esté correctamente formada.");
    }
    return true;
  }

  return false;
}

module.exports = { manejar, ffmpeg, ffmpegPath };
