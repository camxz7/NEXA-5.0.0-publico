"use strict";

// Controles de Nexa en un grupo. El consentimiento de difusión mantiene su propia verificación.
const RESERVADOS = new Set((
  "config cerrargrupo abrirgrupo cerrar abrir resetstats resetall nota borrarnota setbienvenida setdespedida setreglas " +
  "banear desbanear baneados expulsar advertir advertencias silenciar quitarsilencio silenciados resetpuntos historial " +
  "kick warn unwarn mute unmute add tagall hidetag antilink antispam antiflood antibot antiraid antiaudio antipalabras " +
  "bienvenida despedida soloadmins palabras admins grupos misgrupos backup restaurar sugerencias " +
  "addmod delmod mods modlogs modanuncio buscararchivo buscartexto reiniciar anunciar"
).split(" "));

function comandoReservadoGrupo(texto) {
  const t = String(texto ?? "").trim().toLowerCase();
  const nombre = /^!([a-z0-9_-]+)(?=\s|$)/u.exec(t)?.[1];
  return RESERVADOS.has(nombre) ||
    /^!(?:palabra\s+(?:agregar|quitar)|clan\s+crear|torneo\s+crear|evento\s+crear|horario\s+agregar)(?:\s|$)/u.test(t);
}

module.exports = { comandoReservadoGrupo };
