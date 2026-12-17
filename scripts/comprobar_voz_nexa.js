// Prueba de imagen Docker: ejecutables y modelos reales, WhatsApp simulado.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { manejarVoz } = require("../commands/multimedia/voz");
const cfg = require("../config/config");

async function main() {
  assert.equal(cfg.VOZ_PREDETERMINADA, "carlfm");
  const tmpRaiz = fs.mkdtempSync(path.join(os.tmpdir(), "nexa-prueba-nota-"));
  try {
    for (const text of ["!voz Hola, prueba local de Nexa.", "!voz David Hola, prueba local de Nexa."]) {
      const mensajes = [];
      const sock = { sendMessage: async (destino, carga) => mensajes.push({ destino, carga }) };
      assert.equal(await manejarVoz({ text, from: "prueba-local", sock }, { tmpRaiz }), true);
      assert.ok(mensajes.length === 1 || mensajes.length === 2);
      if (mensajes.length === 2) {
        assert.equal(mensajes[0].destino, "prueba-local");
        assert.equal(mensajes[0].carga.text, "🎙️ *Preparando la nota de voz*\nTe la envío al terminar.");
        assert.equal(mensajes[0].carga.audio, undefined);
      }
      const audios = mensajes.filter(({ carga }) => Buffer.isBuffer(carga.audio));
      assert.equal(audios.length, 1);
      const { destino, carga } = mensajes.at(-1);
      assert.strictEqual(carga, audios[0].carga);
      assert.equal(destino, "prueba-local");
      assert.equal(carga.ptt, true);
      assert.equal(carga.mimetype, "audio/ogg; codecs=opus");
      assert.ok(Buffer.isBuffer(carga.audio) && carga.audio.length > 0);
      const prueba = spawnSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,sample_rate,channels",
        "-of", "csv=p=0", "-"], { input: carga.audio, encoding: "utf8", timeout: 5000 });
      assert.equal(prueba.status, 0);
      assert.equal(prueba.stdout.trim(), "opus,48000,1");
      assert.deepEqual(fs.readdirSync(tmpRaiz), []);
    }
    console.info("Nexa: notas CarlFM y David verificadas con audio real; WhatsApp simulado");
  } finally {
    fs.rmSync(tmpRaiz, { recursive: true, force: true });
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
