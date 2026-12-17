const dbm = require("../database/dbManager");
const { coincide, indexarParticipantes } = require("./jid");

async function grupoDisponible(sock, id, sender, esOwner, { exigeRegistro = true, exigePoderEnviar = false } = {}) {
  if (typeof id !== "string" || !id.endsWith("@g.us") || (exigeRegistro && !Object.hasOwn(dbm.todosLosGrupos(), id))) return null;
  try {
    const meta = await sock.groupMetadata(id);
    if (!Array.isArray(meta.participants)) return null;
    indexarParticipantes(meta.participants);
    const tieneId = (p, user) => [p.id, p.jid, p.phoneNumber, p.lid].some((id) => coincide(id, user));
    const bot = [sock.user?.id, sock.user?.lid].filter(Boolean);
    if (!meta.participants.some((p) => bot.some((id) => tieneId(p, id)))) return null;
    if (exigePoderEnviar && meta.announce && !meta.participants.some((p) =>
      bot.some((id) => tieneId(p, id)) && ["admin", "superadmin"].includes(p.admin))) return null;
    if (!esOwner && !meta.participants.some((p) => ["admin", "superadmin"].includes(p.admin) && tieneId(p, sender))) return null;
    return { id, nombre: nombreGrupo(id, meta) };
  } catch { return null; }
}

function idsRegistrados() {
  return Object.keys(dbm.todosLosGrupos()).filter((id) => id.endsWith("@g.us"));
}

function anuncioAutorizado(id) {
  return typeof id === "string" && id.endsWith("@g.us") &&
    Object.hasOwn(dbm.leerAjustes().difusionGrupos || {}, id);
}

function idsAutorizados() {
  return Object.keys(dbm.leerAjustes().difusionGrupos || {}).filter((id) => id.endsWith("@g.us"));
}

async function grupoAnunciable(sock, id, sender) {
  if (!anuncioAutorizado(id)) return null;
  const grupo = await grupoDisponible(sock, id, sender, true, { exigeRegistro: false, exigePoderEnviar: true });
  return anuncioAutorizado(id) ? grupo : null;
}

function nombreGrupo(id, meta) {
  const nombre = typeof meta?.subject === "string"
    ? meta.subject.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, 90)
    : "";
  return nombre || id;
}

async function directorioGrupos(sock) {
  // Solo el dueño en privado puede llegar a esta consulta.
  const actuales = await sock.groupFetchAllParticipating();
  if (!actuales || typeof actuales !== "object" || Array.isArray(actuales)) throw new Error("Lista de grupos no disponible");
  const autorizados = new Set(idsAutorizados());
  const bot = [sock.user?.id, sock.user?.lid].filter(Boolean);
  return Object.entries(actuales).filter(([id, meta]) => id.endsWith("@g.us") && meta && meta.id === id)
    .map(([id, meta]) => {
      const soloAdmins = meta.announce === true;
      const puedeEnviar = !soloAdmins || (meta.participants || []).some((p) =>
        ["admin", "superadmin"].includes(p.admin) && bot.some((jid) =>
          [p.id, p.jid, p.phoneNumber, p.lid].some((dato) => coincide(dato, jid))));
      return { id, nombre: nombreGrupo(id, meta), autorizado: autorizados.has(id), puedeEnviar };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es") || a.id.localeCompare(b.id));
}

module.exports = { grupoDisponible, idsRegistrados, idsAutorizados, anuncioAutorizado, grupoAnunciable, directorioGrupos, nombreGrupo };
