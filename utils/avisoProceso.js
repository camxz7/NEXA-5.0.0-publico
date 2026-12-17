"use strict";

function tarjetaProceso(emoji, titulo, detalle) {
  return [emoji + " *" + titulo + "*", detalle].join("\n");
}

async function avisarProceso(send, emoji, titulo, detalle) {
  try {
    await send(tarjetaProceso(emoji, titulo, detalle));
    return true;
  } catch {
    // Un aviso no entregado no debe cancelar el trabajo.
    return false;
  }
}

module.exports = { tarjetaProceso, avisarProceso };
