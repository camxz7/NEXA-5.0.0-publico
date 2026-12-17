// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 📢 COMANDOS DE COMUNIDAD — Nexa Simple v4
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const cfg    = require("../../config/config");
const { setTimeout: esperar } = require("node:timers/promises");
const dbm    = require("../../database/dbManager");
const { jidNumero } = require("../../utils/helpers");
const { identidadChatPrivado } = require("../../utils/chatPrivado");
const { ownerEnPrivado, AVISO_PRIVADO } = require("../../utils/operacionPrivada");
const { grupoDisponible, idsRegistrados, idsAutorizados, anuncioAutorizado, grupoAnunciable, directorioGrupos } = require("../../utils/gruposAnuncios");
const { informarFalloComando } = require("../../utils/errores");

const { registro } = require("./difusion");

const sesionesAnuncio = new Map();
const DURACION = 120000;
const ENVIANDO = new Set();
const POR_PAGINA = 20;

async function buscarGrupos(sock, sender, owner) {
  const grupos = [];
  for (const id of idsRegistrados()) {
    const grupo = await grupoDisponible(sock, id, sender, owner);
    if (grupo) grupos.push(grupo);
  }
  return grupos;
}

async function manejar(t, text, msg, from, sender, sock, db, tienePermiso, isOwner) {
  const send = (txt, opts = {}) => sock.sendMessage(from, { text: txt, ...opts });
  const esGrupo = from.endsWith("@g.us");
  const autorizacion = await registro(t, from, sender, sock);
  if (autorizacion !== false) return autorizacion;

  const directorio = /^!(?:grupos(?:nexa)?)(?:\s+([1-9]\d*))?$/.exec(t);
  if (directorio || /^!grupos(?:nexa)?(?:\s|$)/.test(t)) {
    if (!isOwner) return send("❌ Solo el creador puede ver todos los grupos.");
    if (!await ownerEnPrivado(sock, from, sender, isOwner)) return send(AVISO_PRIVADO);
    if (!directorio) return send("Uso: !grupos [página]");
    let grupos;
    try { grupos = await directorioGrupos(sock); }
    catch (error) {
      const ref = informarFalloComando("!grupos", "directorio", error);
      return send("❌ No pude consultar tus grupos en WhatsApp. Intenta de nuevo. (ref " + ref + ")");
    }
    if (!grupos.length) return send("📭 WhatsApp no muestra a Nexa en ningún grupo.");
    const pagina = Number(directorio[1] || 1), total = Math.ceil(grupos.length / POR_PAGINA);
    if (pagina > total) return send("❌ No existe esa página. Hay " + total + ".");
    const desde = (pagina - 1) * POR_PAGINA;
    const lineas = grupos.slice(desde, desde + POR_PAGINA).map((g, i) =>
      (desde + i + 1) + ". " + g.nombre + " · " +
      (!g.autorizado ? "falta autorización" : !g.puedeEnviar ? "solo admins; Nexa no puede publicar" : "autorizado"));
    return send("👥 *Grupos donde está Nexa (" + grupos.length + ")* · " + pagina + "/" + total + "\n\n" +
      lineas.join("\n") + (pagina < total ? "\n\nSiguiente: !grupos " + (pagina + 1) : "") +
      "\n\nUn admin del grupo habilita avisos con !anuncio registro autorizar. Para elegir destinos usa !anunciar texto.");
  }

  const identidad = identidadChatPrivado(from, sender);
  if (t === "!misgrupos") {
    if (!identidad) return send(AVISO_PRIVADO);
    const owner = await ownerEnPrivado(sock, from, sender, isOwner);
    await send("🔍 Buscando tus grupos, un momento...");
    const grupos = await buscarGrupos(sock, identidad, owner);
    if (!grupos.length) return send("📭 No se encontraron grupos registrados disponibles.");
    return send((owner ? "👥 *Grupos donde está Nexa*" : "👑 *Grupos donde eres admin*") + "\n\n" +
      grupos.map(({ id, nombre }, i) => (i + 1) + ". *" + nombre + "*\n" + id).join("\n\n"));
  }

  if (/^!anuncio\s+(?:grupos|elegir)(?:\s|$)/.test(t) || /^!anunciar\s+\S/.test(t)) {
    if (!identidad) return send(AVISO_PRIVADO);
    if (!await ownerEnPrivado(sock, from, sender, isOwner)) return send("❌ Solo el Owner puede enviar anuncios a otros grupos.");
    const clave = JSON.stringify([from, identidad]);
    if (ENVIANDO.has(clave)) return send("⏳ Ya estás enviando un anuncio. Espera el resultado.");
    if (/^!anuncio\s+grupos(?:\s|$)|^!anunciar\s+\S/.test(t)) {
      const texto = text.trim().replace(/^!(?:anuncio\s+grupos|anunciar)\s*/i, "").trim();
      if (!texto) return send("Uso: !anuncio grupos [texto del anuncio]");
      if (texto.length > 3000) return send("❌ El anuncio supera 3.000 caracteres.");
      for (const [k, v] of sesionesAnuncio) if (Date.now() >= v.vence) sesionesAnuncio.delete(k);
      const sesion = { sock, vence: Date.now() + DURACION, texto, grupos: null };
      sesionesAnuncio.set(clave, sesion);
      const autorizados = idsAutorizados();
      if (!autorizados.length) {
        sesionesAnuncio.delete(clave);
        return send("📭 Ningún grupo ha autorizado anuncios. Usa !grupos para ver dónde está Nexa. Un admin de cada grupo debe escribir !anuncio registro autorizar.");
      }
      await send("🔍 Buscando grupos que autorizaron anuncios...");
      const grupos = [];
      for (const id of autorizados) {
        if (sesionesAnuncio.get(clave) !== sesion || Date.now() >= sesion.vence) break;
        const grupo = await grupoAnunciable(sock, id, identidad);
        if (grupo) grupos.push(grupo);
      }
      if (sesionesAnuncio.get(clave) !== sesion) return true;
      if (!grupos.length || Date.now() >= sesion.vence) {
        sesionesAnuncio.delete(clave);
        return send("📭 Nexa no pudo publicar en los grupos autorizados. Revisa !grupos para ver si sigue dentro o si solo pueden escribir los admins.");
      }
      sesion.grupos = grupos;
      sesion.vence = Date.now() + DURACION;
      for (let i = 0; i < grupos.length; i += POR_PAGINA) {
        if (sesionesAnuncio.get(clave) !== sesion) return true;
        await send("📢 *¿A qué grupos enviar el anuncio?*\n\n" +
          grupos.slice(i, i + POR_PAGINA).map(({ nombre }, j) => (i + j + 1) + ". " + nombre).join("\n") +
          "\n\n_Envía !anuncio elegir 1,3 en este chat, con los números que correspondan. Vence en 2 minutos._");
      }
      return true;
    }

    const sesion = sesionesAnuncio.get(clave);
    if (!sesion || sesion.sock !== sock || Date.now() >= sesion.vence) {
      sesionesAnuncio.delete(clave);
      return send("⏳ La selección no existe o caducó. Usa !anuncio grupos con el texto otra vez.");
    }
    if (!sesion.grupos) return send("⏳ Espera a que Nexa muestre los grupos.");
    const numeros = /^!anuncio\s+elegir\s+([1-9]\d{0,5}(?:\s*,\s*[1-9]\d{0,5})*)$/.exec(t);
    const elegidos = numeros && [...new Set(numeros[1].split(",").map(Number))]
      .map((n) => sesion.grupos[n - 1]);
    if (!elegidos?.length || elegidos.some((g) => !g)) return send("❌ Usa uno o varios números de la lista: !anuncio elegir 1,3.");
    if (elegidos.length > cfg.DIFUSION_MAX_GRUPOS) {
      return send("❌ Demasiados grupos elegidos. Reduce la selección.");
    }
    // Consumir antes del primer await evita duplicados.
    sesionesAnuncio.delete(clave);
    ENVIANDO.add(clave);
    try {
      const enviados = [], excluidos = [], fallos = [], sinHistorial = [];
      for (const [i, elegido] of elegidos.entries()) {
        const grupo = await grupoAnunciable(sock, elegido.id, identidad);
        const owner = await ownerEnPrivado(sock, from, sender, isOwner);
        if (!grupo || !owner || Date.now() >= sesion.vence || !anuncioAutorizado(grupo.id)) {
          excluidos.push(elegido.nombre);
          continue;
        }
        try {
          await sock.sendMessage(grupo.id, { text: "📢 *ANUNCIO*\n\n" + sesion.texto + "\n\n— _Nexa Plus_" });
          enviados.push(grupo.nombre);
          try {
            dbm.addAnnouncement({ texto: sesion.texto, grupo: grupo.nombre, grupoId: grupo.id,
              por: jidNumero(sender), fecha: new Date().toISOString() });
          } catch (error) { sinHistorial.push(informarFalloComando("!anuncio", "historial", error)); }
        } catch (error) {
          fallos.push(informarFalloComando("!anuncio", "entrega", error));
        }
        if (i + 1 < elegidos.length) await esperar(cfg.DIFUSION_PAUSA_MS);
      }
      if (elegidos.length === 1 && excluidos.length) return send("❌ Ya no puedes enviar el anuncio a ese grupo.");
      if (elegidos.length === 1 && enviados.length && !sinHistorial.length) return send("✅ Anuncio enviado a *" + enviados[0] + "*.");
      return send("📢 Envío terminado: " + enviados.length + " enviados, " + excluidos.length + " excluidos y " +
        fallos.length + " con error." + (fallos.length ? "\nReferencias: " + fallos.slice(0, 5).join(", ") : "") +
        (sinHistorial.length ? "\n⚠️ " + sinHistorial.length + " avisos enviados no quedaron en el historial." : ""));
    } finally { ENVIANDO.delete(clave); }
  }

  if (t === "!anuncios" || t === "!anunciar") {
    const global = await ownerEnPrivado(sock, from, sender, isOwner);
    if (t === "!anunciar" && !global) return send("❌ Solo el Owner puede abrir este panel en privado.");
    const lista = dbm.getAnnouncements(100).filter((a) =>
      a?.tipo !== "sugerencia" && typeof a?.texto === "string" && (global || (esGrupo && a.grupoId === from))).slice(0, 10);
    const guia = global ? "📢 *Anuncios del Owner*\n• !grupos · Consulta los grupos actuales de Nexa.\n• !anuncio grupos texto · Elige uno o varios grupos autorizados.\n• !anuncioall texto · Envía a todos los autorizados tras confirmar.\n\n" : "";
    if (!lista.length) return send(guia + "📭 No hay anuncios registrados para esta consulta.");
    return send(guia + "📢 *Últimos anuncios (" + lista.length + "):*\n\n" +
      lista.map((a, i) => (i + 1) + ". *" + a.grupo + "* — " +
        new Date(a.fecha).toLocaleDateString("es-CO") + "\n_" + a.texto.slice(0, 60) + "_").join("\n\n"));
  }

  // ── !sugerencia texto ──────────────────────────────────────────────────
  if (t.startsWith("!sugerencia ")) {
    const texto = text.replace(/^!sugerencia\s+/i, "").trim();
    if (!texto) return send("❌ Uso: !sugerencia [tu sugerencia]");
    require("../sugerencias/almacen").agregar("generales", jidNumero(sender), texto);
    return send("✅ Sugerencia recibida. ¡Gracias!");
  }

  // ── !encuesta pregunta | op1 | op2 ... ────────────────────────────────
  if (t.startsWith("!encuesta ")) {
    const contenido = text.replace(/^!encuesta\s+/i, "").trim();
    const partes    = contenido.split("|").map(p => p.trim()).filter(Boolean);
    if (partes.length < 3) return send("❌ Uso: !encuesta pregunta | opción 1 | opción 2 | ...\nEjemplo: !encuesta ¿Cuál prefieres? | Opción A | Opción B | Opción C");

    const pregunta = partes[0];
    const opciones = partes.slice(1);
    const emojis   = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣"];

    let txt = `📊 *Encuesta:*\n\n❓ ${pregunta}\n\n`;
    opciones.forEach((op, i) => { txt += `${emojis[i] || `${i+1}.`} ${op}\n`; });
    txt += `\n_Responde con el número de tu opción._`;
    return send(txt);
  }

  return false;
}

module.exports = { manejar };
