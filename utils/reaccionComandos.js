"use strict";

const CATEGORIAS = [
  [/^(?:menu|menú|nexa|ayuda)$/u, "📋"],
  [/^(?:yt|video|mp4)$/u, "🎬"],
  [/^(?:audio|mp3|jamendo)$/u, "🎵"],
  [/^letras?$/u, "📝"],
  [/^(?:voz|voces)$/u, "🎙️"],
  [/^(?:ping)$/u, "🏓"],
  [/^(?:buscar)$/u, "🔎"],
  [/^(?:juegos|trivia|dado|moneda|ppt|adivina|ruleta|memoria|emoji|math)$/u, "🎮"],
  [/^(?:ia|preguntas|resumir|traducir|codigo|código|explicar|analizar|contexto|proveedor|gemini|grok|groq|glm)$/u, "🤖"],
  [/^(?:banear|desbanear|kick|expulsar|advertir|warn|silenciar|mute|antilink|antispam|antiflood|antiraid|cerrargrupo|abrirgrupo)$/u, "🛡️"],
  [/^(?:calcular)$/u, "🧮"],
  [/^(?:soyowner|panel|diagnostico|diagnóstico|debug|ytestado)$/u, "🔎"],
];

const ESTADOS = new Map([
  ["yt", ["🎞️", "🎬"]], ["video", ["🎞️", "🎬"]], ["audio", ["🎧", "🎵"]],
  ["jamendo", ["🎧", "🎵"]], ["mp3", ["🎧", "🎵"]], ["mp4", ["🎞️", "🎬"]],
  ["voz", ["🎙️", "🔊"]], ["preguntas", ["🤔", "💡"]], ["resumir", ["📖", "📝"]],
  ["traducir", ["🌐", "🔤"]], ["codigo", ["🧩", "💻"]],
  ["explicar", ["🧠", "📚"]], ["analizar", ["🔍", "📊"]],
]);
const ERRORES = new Map([["entrada", "⚠️"], ["acceso", "🚫"], ["limite", "⌛"]]);

function emojiComando(texto) {
  if (typeof texto !== "string") return null;
  const entrada = texto.trim().toLowerCase();
  const nombre = entrada === "nexa" ? entrada : /^!(\p{L}[\p{L}\p{N}_-]*)(?=$|[\s:])/u.exec(entrada)?.[1];
  if (!nombre) return null;
  if (nombre === "buscar" && /^!buscar\s+canci[oó]n(?:\s|$)/u.test(entrada)) return "🎵";
  if (nombre === "ayuda" && /^!ayuda\s+\S/u.test(entrada)) return "❔";
  return CATEGORIAS.find(([patron]) => patron.test(nombre))?.[1] || "📩";
}

async function enviarReaccion(sock, chat, key, emoji) {
  if (!emoji || !key?.id || key.fromMe || key.remoteJid !== chat) return false;
  try {
    await sock.sendMessage(chat, { react: { text: emoji, key } });
    return true;
  } catch {
    // Una reacción no entregada no debe bloquear el comando ni exponer su texto.
    return false;
  }
}

function reaccionarComando(sock, chat, key, texto) {
  return enviarReaccion(sock, chat, key, emojiComando(texto));
}

function tareaIAExplicita(texto) {
  const accion = /^!(?:gemini|grok|groq|glm)[ \t]+([\p{L}]+)(?=[ \t:]|$)/u.exec(texto ?? "")?.[1];
  const t = accion?.normalize("NFD").replace(/\p{M}/gu, "");
  return t === "pregunta" ? "preguntas" : t === "amorosa" || t === "iaamorosa" ? "preguntas" : ESTADOS.has(t) ? t : null;
}

function usaReaccionEstado(texto) {
  return Boolean(tareaIAExplicita(texto)) || /^!(?:(?:yt|video|mp4|audio|mp3|jamendo)(?:\s|$)|voz(?=$|[\s:])|(?:preguntas|resumir|traducir|codigo|explicar|analizar):)/u.test(texto);
}

// Una reacción posterior al mismo mensaje sustituye a la anterior en WhatsApp.
// La cola conserva el orden aunque el trabajo termine antes de enviar ⏳.
function crearReaccionEstado(sock, chat, key, texto) {
  const comando = /^!([a-z][a-z0-9]*)(?=$|[\s:])/u.exec(texto ?? "")?.[1];
  let [procesando, correcto] = ESTADOS.get(tareaIAExplicita(texto) || comando) ?? ["⏳", "✅"];
  if (comando === "voz" && /^!voz\s+lista\s*$/u.test(texto)) correcto = "🎛️";
  let cola = Promise.resolve();
  let pendiente = false;
  let finalizado = false;
  const enviar = (emoji) => { cola = cola.then(() => enviarReaccion(sock, chat, key, emoji)); return cola; };
  return {
    iniciar() {
      if (pendiente || finalizado) return cola;
      pendiente = true;
      return enviar(procesando);
    },
    terminar(ok, motivo) {
      if (finalizado) return cola;
      finalizado = true;
      return enviar(ok ? correcto : (ERRORES.get(motivo) ?? "❌"));
    },
  };
}

module.exports = { emojiComando, reaccionarComando, usaReaccionEstado, crearReaccionEstado };
