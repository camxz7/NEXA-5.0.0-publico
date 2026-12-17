"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const raiz = fs.existsSync(path.join(__dirname, "commands")) ? __dirname : path.join(__dirname, "..");
const { generarMenu, leerMenu, responderBusqueda, SECCIONES, SECCIONES_OWNER } = require(path.join(raiz, "utils/menuComandos"));

const abrir = (texto, opciones = {}) => {
  const { seccion, modo } = leerMenu(texto);
  return generarMenu(seccion, { ...opciones, modo });
};

assert.equal(leerMenu("!ayuda"), null, "La ayuda general sigue en el dispatcher");
assert.equal(leerMenu("!ayudame grupos"), null);
assert.equal(leerMenu("!ayuda\nmultimedia"), null);
assert.equal(leerMenu("!ayuda " + "a".repeat(81)), null);
assert.deepEqual(leerMenu("!AYUDA protección"), { seccion: "moderacion", modo: "ayuda" });
assert.deepEqual(leerMenu("!menú completo canciones"), { seccion: "musica" });
assert.deepEqual(leerMenu("nexa"), { seccion: "" });
console.log("PASS Ayuda por apartado reconoce alias y tildes sin ocupar la ayuda general");

const portada = abrir("!menu");
assert.match(portada, /bot de WhatsApp.*organizar grupos/);
assert.match(portada, /\*!menu por que\*.*¿Por qué Nexa\?/);
console.log("PASS La portada explica para qué sirve Nexa y enlaza su historia");

const porQue = abrir("!menú por qué");
for (const forma of ["!menu por que", "!menu porque", "!ayuda por qué"]) {
  assert.equal(abrir(forma), porQue);
}
assert.match(porQue, /\*Historia\*/);
assert.match(porQue, /\*Para qué sirve\*/);
assert.match(porQue, /\*Nuestro compromiso\*/);
assert.match(porQue, /solo el Owner maneja la administración/);
assert.match(porQue, /\*!menu\* · Volver al inicio/);
assert.doesNotMatch(porQue, /!panel|!diagnostico|!menu administracion/);
assert.equal(abrir("!menu por que", { ownerPrivado: true }), porQue);
console.log("PASS La historia y los compromisos aparecen sin mostrar comandos reservados");
for (const id of Object.keys(SECCIONES).filter(id => !SECCIONES_OWNER.has(id))) {
  assert.ok(portada.includes("*!menu " + id + "* · *!ayuda " + id + "*"));
  const listado = abrir("!menu " + id);
  const ayuda = abrir("!ayuda " + id);
  assert.match(listado, /^\*NEXA · /);
  assert.match(ayuda, /^\*CÓMO USAR · /);
  assert.match(ayuda, /\*Ejemplos\*/);
  assert.ok(listado.includes("*!ayuda " + id + "*"));
  assert.ok(ayuda.includes("*!menu " + id + "*"));
}
assert.match(abrir("!ayuda canciones"), /!mp3 URL/);
assert.match(abrir("!ayuda voces"), /!voz David Hola, equipo/);
assert.match(abrir("!ayuda moderación", { ownerPrivado: true }), /administrador del grupo/);
assert.match(abrir("!ayuda ia"), /dos puntos/);
console.log("PASS Todas las secciones públicas enlazan su catálogo y su guía con ejemplos");

assert.doesNotMatch(portada, /!ayuda sistema|!panel|!errores/);
assert.match(abrir("!ayuda owner"), /solo para el Owner/i);
assert.doesNotMatch(abrir("!ayuda owner"), /!panel|!errores/);
assert.match(abrir("!ayuda sistema", { ownerPrivado: true }), /!diagnostico/);
assert.match(abrir("!menu", { ownerPrivado: true }), /!ayuda sistema/);
assert.match(abrir("!ayuda apartado-inexistente"), /No encontré ese apartado/);
assert.doesNotMatch(abrir("!ayuda apartado-inexistente"), /apartado-inexistente/);
console.log("PASS La guía de Sistema sigue protegida y la ayuda desconocida no repite entradas");
assert.match(abrir("!menu grupos"), /!encuesta/);
assert.match(abrir("!ayuda grupos"), /!reglas/);
assert.doesNotMatch(abrir("!menu grupos"), /!setreglas|!tagall|!kick/);
assert.doesNotMatch(responderBusqueda("admin"), /!setreglas|!tagall|!kick/);
assert.match(abrir("!menu administracion"), /solo para el Owner/i);
assert.match(abrir("!menu administracion", { ownerPrivado: true }), /!setreglas/);
console.log("PASS Grupos muestra participación pública y protege administración en menú, ayuda y búsqueda");
