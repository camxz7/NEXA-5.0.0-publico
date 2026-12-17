const { avisarProceso } = require("../../utils/avisoProceso");
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 🧠 COMANDOS DE IA
// Maneja: !preguntas, !resumir, !traducir,
//         !codigo, !explicar, !analizar,
//         !contexto, !limpiarcontexto
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const crypto  = require("crypto");
const groq    = require("../../providers/groq");
const grok    = require("../../providers/grok");
const gemini  = require("../../providers/gemini");
const glm     = require("../../providers/glm");
const cache   = require("../../cache/cache");
const logger  = require("../../utils/logger");
const cfg     = require("../../config/config");
const { agregarMensajes, limpiarContexto, getContexto, iniciarConsulta, limpiarHistoricoExacto } = require("../../database/contextos");
const { identidadChatPrivado } = require("../../utils/chatPrivado");
const { esConsultaTecnica } = require("../../utils/helpers");
const { verificarLimiteIA } = require("../../utils/cooldown");
const { informarFalloComando } = require("../../utils/errores");

// Prioridad de proveedores de texto: Groq → Grok → Gemini → GLM
function proveedorTextoActivo() {
  if (groq.habilitado)   return groq;
  if (grok.habilitado)   return grok;
  if (gemini.habilitado) return gemini;
  if (glm.habilitado)    return glm;
  return null;
}

const PROVEEDORES = Object.freeze({ groq, grok, gemini, glm });
const TAREAS = Object.freeze({
  preguntas: [null, "preguntas"],
  codigo: ["Entrega código funcional, con una explicación breve en español.", "codigo"],
  resumir: ["Resume en español los puntos clave del texto.", "normal"],
  traducir: ["Traduce del español al inglés o, si el texto está en otro idioma, al español.", "normal"],
  explicar: ["Explica en español con ejemplos claros.", "tecnica"],
  analizar: ["Analiza objetivamente en español y distingue hechos de suposiciones.", "normal"],
  amorosa: ["Ofrece consejo amable, respetuoso y apropiado para todas las edades. No coquetees, no finjas ser pareja ni pidas datos íntimos o personales. Prioriza el consentimiento, los límites, la seguridad y el apoyo humano.", "normal"],
  voz: ["Responde en español en una o dos frases breves, para leer en voz alta. Usa texto sencillo, sin enlaces ni formato.", "voz"],
});

function estadoProveedor(id) {
  const p = Object.hasOwn(PROVEEDORES, id) ? PROVEEDORES[id] : null;
  if (!p?.habilitado) return "sin configurar";
  const permitidos = (process.env.NEXA_IA_GRATIS || "").toLowerCase().split(",").map((s) => s.trim());
  return permitidos.includes(id) ? "habilitado" : "cuota gratuita sin verificar";
}

async function responderProveedor(text, from, sender, sock, isOwner, estado) {
  const m = /^!(groq|grok|gemini|glm)(?=\s|$)(?:[ \t]+([\p{L}]+)(?=[ \t:]|$))?/iu.exec(text.trim());
  if (!m) return false;
  const id = m[1].toLowerCase();
  const prov = PROVEEDORES[id];
  const send = (contenido) => sock.sendMessage(from, { text: contenido });
  const fallo = async (mensaje, motivo) => {
    void estado?.terminar(false, motivo);
    await send(mensaje);
    return true;
  };
  const accion = m[2]?.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const nombres = { iaamorosa: "amorosa", pregunta: "preguntas" };
  const tarea = Object.hasOwn(nombres, accion) ? nombres[accion] : accion;
  const entrada = text.trim().slice(m[0].length).replace(/^[ \t]*:[ \t]*/, "").trim();
  if (!Object.hasOwn(TAREAS, tarea) || !entrada || entrada.length > 3000) {
    return fallo("Uso: !" + id + " preguntas: tu consulta. Máximo 3.000 caracteres. Consulta !menu ia " + id + ".", "entrada");
  }
  if (!identidadChatPrivado(sender, sender) || (!from.endsWith("@g.us") && !identidadChatPrivado(from, sender))) {
    return fallo("❌ No pude verificar la conversación.", "acceso");
  }
  const disponibilidad = estadoProveedor(id);
  if (disponibilidad !== "habilitado") {
    return fallo("⚠️ " + prov.nombre + ": " + disponibilidad + ". Nexa no cambió de proveedor.", "acceso");
  }
  if (!isOwner) {
    const limite = verificarLimiteIA(sender);
    if (!limite.ok) return fallo(limite.mensaje, "limite");
  }

  void estado?.iniciar();
  void avisarProceso(send, "🧠", "Consultando a " + prov.nombre, "Nexa no cambiará de proveedor.");
  const [sistema, perfil] = TAREAS[tarea];
  const tokens = perfil === "voz" ? 160 : perfil === "preguntas" ? calcularTokens(entrada) : cfg.TOKENS[perfil];
  let resultado;
  try {
    // El usuario eligió enviar solo esta consulta al proveedor indicado.
    // No se reenvían ni guardan historiales o respuestas de otros proveedores.
    resultado = await prov.llamar(entrada, tokens, [], sistema);
  } catch {
    resultado = { ok: false, codigo: "IA_RED" };
  }
  if (!resultado?.ok || typeof resultado.texto !== "string" || !resultado.texto.trim()) {
    if (resultado?.esperado) return fallo("⚠️ " + prov.nombre + " no pudo responder a esa consulta. Prueba reformularla.", "entrada");
    if (resultado?.http === 429) return fallo("⏳ " + prov.nombre + " alcanzó un límite. Nexa no cambió de proveedor.", "limite");
    const ref = informarFalloComando("!" + id, "proveedor", null, {
      proveedor: prov.nombre, http: resultado?.http, codigo: resultado?.codigo ?? "IA_RESPUESTA_FALLIDA",
    });
    return fallo("❌ " + prov.nombre + " no respondió. Nexa no cambió de proveedor. (ref " + ref + ")");
  }
  await send("🧠 *" + prov.nombre + (tarea === "voz" ? " (texto para la nota de voz)" : "") + ":*\n\n" +
    resultado.texto.slice(0, 8000));
  if (tarea === "voz") {
    const moduloVoz = require("../multimedia/voz");
    const locucion = moduloVoz.normalizarTextoVoz(resultado.texto).slice(0, cfg.VOZ_MAX_CHARS).trim();
    if (!locucion) return fallo("❌ No quedó texto para generar la nota de voz.");
    await moduloVoz.manejarVoz({ text: "!voz CarlFM " + locucion, from, sock, estado });
  } else void estado?.terminar(true);
  return true;
}

function calcularTokens(texto) {
  if (esConsultaTecnica(texto)) return cfg.TOKENS.tecnica;
  if (texto.length > 300)       return cfg.TOKENS.normal;
  return cfg.TOKENS.simple;
}

// Clave de caché: distingue tipo de comando, proveedor, override, historial
// del usuario (la respuesta depende de él) y la pregunta normalizada.
function _hash(txt) { return crypto.createHash("sha1").update(String(txt)).digest("hex").slice(0, 16); }
function claveCacheIA(tipo, proveedor, pregunta, systemOverride, historial) {
  const norm = String(pregunta).toLowerCase().trim();
  const ctx  = historial.length
    ? _hash(JSON.stringify(historial.map(m => [m.role, m.content])))
    : "sin-contexto";
  const ov   = systemOverride ? _hash(systemOverride) : "sin-override";
  return `${tipo}|${proveedor.nombre}|${ov}|${ctx}|${norm}`;
}

async function ejecutarIA(chatId, userId, isOwner, pregunta, maxTokens, proveedor, systemOverride = null, tipo = "preguntas") {
  // Verificar límite de uso
  if (!isOwner) {
    const limite = verificarLimiteIA(userId);
    if (!limite.ok) return { ok: false, texto: limite.mensaje };
  }

  const consulta = iniciarConsulta(chatId, userId);
  if (!consulta) return { ok: false, texto: "❌ No pude verificar la conversación." };
  try {
    const historial = getContexto(chatId, userId);
    const clave = claveCacheIA(tipo, proveedor, pregunta, systemOverride, historial);
    const cachedResp = cache.getIA(clave);
    const resultado = cachedResp ? { ok: true, texto: cachedResp } :
      await proveedor.llamar(pregunta, maxTokens, historial, systemOverride);
    if (!resultado.ok) {
      if (resultado.esperado) return { ok: false, texto: resultado.mensaje };
      const ref = informarFalloComando(`!${tipo}`, "proveedor", null, {
        proveedor: proveedor.nombre, http: resultado.http,
        codigo: resultado.codigo ?? "IA_RESPUESTA_FALLIDA",
      });
      return { ok: false, texto: `${resultado.mensaje} (ref ${ref})` };
    }
    if (!consulta.vigente()) return { ok: false, texto: "La consulta se descartó porque limpiaste el contexto." };
    agregarMensajes(chatId, userId, [{ role: "user", content: pregunta }, { role: "assistant", content: resultado.texto }]);
    if (!cachedResp) {
      cache.setIA(clave, resultado.texto);
      logger.command(userId, "IA:" + proveedor.nombre);
    }
    return { ok: true, texto: resultado.texto };
  } finally {
    consulta.terminar();
  }
}

// ── Handler principal de comandos IA ──────────────────────────────────────
async function manejar(t, text, msg, from, sender, sock, isOwner = false, estado) {
  if (await responderProveedor(text, from, sender, sock, isOwner, estado)) return true;
  const send = (txt) => sock.sendMessage(from, { text: txt });
  const enviarFallo = (txt, motivo = "entrada") => { void estado?.terminar(false, motivo); return send(txt); };
  const entregarIA = async (cabecera, resp) => {
    try {
      await send(resp.ok ? cabecera + "\n\n" + resp.texto : resp.texto);
      void estado?.terminar(resp.ok);
    } catch (error) {
      void estado?.terminar(false);
      throw error;
    }
  };

  if (/^!(?:(?:preguntas|resumir|traducir|codigo|explicar|analizar):|(?:contexto|limpiarcontexto)(?:\s|$))/.test(t) &&
    !from.endsWith("@g.us") && !identidadChatPrivado(from, sender)) return enviarFallo("❌ No pude verificar la conversación.", "acceso");

  // !preguntas: [pregunta]
  if (t.startsWith("!preguntas:")) {
    const pregunta = text.replace(/^!preguntas:/i, "").trim();
    if (!pregunta) return enviarFallo("❌ Uso: *!preguntas: tu pregunta*\nEjemplo: !preguntas: ¿Cómo funciona una API REST?");
    const prov = proveedorTextoActivo();
    if (!prov) return enviarFallo("⚠️ Ningún proveedor de IA está configurado. Consulta !menu ia.");
    void estado?.iniciar();
    void avisarProceso(send, "🧠", "Preparando la respuesta", "La respuesta aparecerá en este chat.");
    const resp = await ejecutarIA(
      from, sender, isOwner, pregunta, calcularTokens(pregunta), prov);
    await entregarIA(`🧠 *${prov.nombre}:*`, resp);
    return;
  }

  // !resumir: [texto]
  if (t.startsWith("!resumir:")) {
    const contenido = text.replace(/^!resumir:/i, "").trim();
    if (!contenido) return enviarFallo("❌ Uso: *!resumir: texto a resumir*");
    const prov = proveedorTextoActivo();
    if (!prov) return enviarFallo("⚠️ Ningún proveedor de IA configurado.");
    void estado?.iniciar();
    void avisarProceso(send, "📋", "Preparando el resumen", "La respuesta aparecerá en este chat.");
    const resp = await ejecutarIA(
      from, sender, isOwner,
      `Resume el siguiente texto de forma clara y concisa en español, manteniendo los puntos clave:\n\n${contenido}`,
      cfg.TOKENS.normal, prov,
      "Eres un asistente que resume textos. Devuelve solo el resumen, claro y estructurado.",
      "resumir"
    );
    await entregarIA(`📋 *Resumen:*`, resp);
    return;
  }

  // !traducir: [texto]
  if (t.startsWith("!traducir:")) {
    const contenido = text.replace(/^!traducir:/i, "").trim();
    if (!contenido) return enviarFallo("❌ Uso: *!traducir: texto*\n(Detecta el idioma y traduce automáticamente)");
    const prov = proveedorTextoActivo();
    if (!prov) return enviarFallo("⚠️ Ningún proveedor de IA configurado.");
    void estado?.iniciar();
    void avisarProceso(send, "🌐", "Preparando la traducción", "La respuesta aparecerá en este chat.");
    const resp = await ejecutarIA(
      from, sender, isOwner,
      `Detecta el idioma del siguiente texto y tradúcelo: si está en español tradúcelo al inglés, si está en otro idioma tradúcelo al español. Devuelve SOLO la traducción:\n\n${contenido}`,
      cfg.TOKENS.normal, prov,
      "Eres un traductor preciso. Devuelve únicamente el texto traducido, sin comentarios.",
      "traducir"
    );
    await entregarIA(`🌐 *Traducción:*`, resp);
    return;
  }

  // !codigo: [descripción o código]
  if (t.startsWith("!codigo:")) {
    const consulta = text.replace(/^!codigo:/i, "").trim();
    if (!consulta) return enviarFallo("❌ Uso: *!codigo: descripción del código que necesitas*\nEjemplo: !codigo: función en Python que ordena una lista de diccionarios por fecha");
    const prov = proveedorTextoActivo();
    if (!prov) return enviarFallo("⚠️ Ningún proveedor de IA configurado.");
    void estado?.iniciar();
    void avisarProceso(send, "💻", "Preparando el código", "La respuesta aparecerá en este chat.");
    const resp = await ejecutarIA(
      from, sender, isOwner, consulta, cfg.TOKENS.codigo, prov,
      `Eres un experto programador. Al responder:
1. Entrega el código completo y funcional.
2. Comenta las partes importantes.
3. Explica brevemente cómo funciona.
4. Menciona dependencias o instalaciones necesarias.
5. Señala posibles errores comunes y cómo evitarlos.
Responde siempre en español.`,
      "codigo"
    );
    await entregarIA(`💻 *Código:*`, resp);
    return;
  }

  // !explicar: [concepto o código]
  if (t.startsWith("!explicar:")) {
    const consulta = text.replace(/^!explicar:/i, "").trim();
    if (!consulta) return enviarFallo("❌ Uso: *!explicar: concepto o código*\nEjemplo: !explicar: ¿Qué es una promesa en JavaScript?");
    const prov = proveedorTextoActivo();
    if (!prov) return enviarFallo("⚠️ Ningún proveedor de IA configurado.");
    void estado?.iniciar();
    void avisarProceso(send, "📖", "Preparando la explicación", "La respuesta aparecerá en este chat.");
    const resp = await ejecutarIA(
      from, sender, isOwner, consulta, cfg.TOKENS.tecnica, prov,
      "Eres un profesor experto. Explica el concepto de forma clara, con ejemplos prácticos y analogías cuando ayuden. Responde en español.",
      "explicar"
    );
    await entregarIA(`📖 *Explicación:*`, resp);
    return;
  }

  // !analizar: [texto o situación]
  if (t.startsWith("!analizar:")) {
    const consulta = text.replace(/^!analizar:/i, "").trim();
    if (!consulta) return enviarFallo("❌ Uso: *!analizar: texto, situación o problema*");
    const prov = proveedorTextoActivo();
    if (!prov) return enviarFallo("⚠️ Ningún proveedor de IA configurado.");
    void estado?.iniciar();
    void avisarProceso(send, "🔍", "Analizando la consulta", "La respuesta aparecerá en este chat.");
    const resp = await ejecutarIA(
      from, sender, isOwner, consulta, cfg.TOKENS.normal, prov,
      "Eres un analista experto. Analiza objetivamente lo que se te presenta, identifica puntos clave, pros/contras o factores relevantes. Responde en español.",
      "analizar"
    );
    await entregarIA(`🔍 *Análisis:*`, resp);
    return;
  }

  // !contexto — ver historial de conversación
  if (t === "!contexto") {
    const historial = getContexto(from, sender);
    if (!historial.length) return send("📭 No tienes conversación guardada. Empieza con !preguntas:");
    let txt = `💬 *Tu contexto de conversación (${historial.length} mensajes):*\n\n`;
    historial.slice(-6).forEach((m, i) => {
      const rol = m.role === "user" ? "👤 Tú" : "🤖 IA";
      txt += `${rol}: ${m.content.slice(0, 100)}${m.content.length > 100 ? "..." : ""}\n\n`;
    });
    return send(txt);
  }

  if (t === "!limpiarcontexto antiguo") {
    if (!identidadChatPrivado(from, sender)) return send("Usa este comando en tu chat privado con Nexa.");
    return send(limpiarHistoricoExacto(sender)
      ? "✅ Eliminé únicamente tu entrada histórica exacta."
      : "No encontré una entrada histórica exacta para este remitente.");
  }

  // !limpiarcontexto — resetear historial
  if (t === "!limpiarcontexto") {
    if (!limpiarContexto(from, sender)) return send("❌ No pude verificar la conversación.");
    return send("🔄 Contexto de conversación limpiado. La IA empezará desde cero.");
  }

  // !proveedor — ver cuál IA está activa
  if (t === "!proveedor") {
    const prov = proveedorTextoActivo();
    return send("🔌 *Proveedores de IA*\n\n" +
      Object.entries(PROVEEDORES).map(([id, p]) => "• !" + id + " · " + p.nombre + ": " + estadoProveedor(id)).join("\n") +
      "\n\nModo automático (comandos clásicos): " + (prov?.nombre || "sin configurar") +
      ". Los comandos con nombre nunca cambian de proveedor.");
  }

  return false; // no fue un comando de IA
}

module.exports = { manejar, estadoProveedor };
