const { MENU_JUEGOS } = require("../commands/juegos/menu");

// Cada sección mantiene hasta seis accesos rápidos y una página de detalle.
const SECCIONES = {
  "chat": {
    titulo: "💬 Chats privados",
    muestra: ["!preguntas:","!traducir:","!voz","!ficha","!letra","!buscar"],
    detalle: "*🧠 Asistente*\n• !preguntas: [pregunta] | !traducir: [texto] | !resumir: [texto]\n• !menu ia · Elige un proveedor.\n• !contexto | !limpiarcontexto · Consulta o limpia tu conversación.\n\n*🎧 Música y voz*\n• !voz texto · Convierte texto en nota de voz local.\n• !ficha Artista | Canción · Consulta la ficha de una canción.\n• !letra Artista | Canción · Busca una letra autorizada.\n\n*🔎 Para orientarte*\n• !buscar voz · Encuentra comandos.\n• !menu grupos · Consulta los comandos que se usan dentro de un grupo.",
  },
  "grupos": {
    titulo: "👥 Grupos",
    muestra: ["!reglas","!grupoinfo","!actividad","!encuesta","!notas","!proximocumple"],
    detalle: "*📌 Información y participación*\n• !reglas · Lee las reglas del grupo.\n• !grupoinfo | !usuarios · Consulta información y número de miembros.\n• !anuncios | !notas · Lee avisos y notas.\n• !encuesta pregunta | opción 1 | opción 2 · Organiza una votación.\n\n*📊 Actividad y eventos*\n• !actividad | !miinfo | !topmensajes · Consulta la actividad del grupo.\n• !cumple nombre DD/MM | !proximocumple · Registra y consulta cumpleaños.\n• !sugerencia texto | !recomendaciones · Propón cambios a Nexa.\n\n*📚 Académico y juegos*\n• !tarea materia descripción | !tareas | !examen materia fecha | !examenes\n• !agregar comando: | !cambiar comando: | !mejorar comando:\n• !gaming · Consulta clanes, torneos, escuadras y horarios.",
  },
  "administracion": {
    titulo: "⚙️ Administración de grupos (Owner)",
    muestra: ["!config","!setreglas","!cerrargrupo","!abrirgrupo","!setbienvenida","!tagall"],
    detalle: "_Consulta esta guía en privado y usa los controles desde el grupo que quieres gestionar._\n• !config | !setreglas texto | !cerrargrupo / !abrirgrupo\n• !setbienvenida texto | !setdespedida texto\n• !nota texto | !borrarnota número | !resetstats | !resetall\n• !add número | !tagall mensaje | !hidetag mensaje\n• !clan crear nombre | !torneo crear nombre | fecha | premio\n• !evento crear título | fecha | detalle | !horario agregar actividad | hora\n\n*📢 Directorio y anuncios privados*\n• !grupos o !gruposnexa · Lista en vivo y estado de autorización.\n• !anuncios · Abre el panel de anuncios.\n• !anuncio grupos texto · Elige con !anuncio elegir 1,3.\n• !anuncioall texto · Envía a todos los autorizados tras confirmar.",
  },
  "moderacion": {
    "titulo": "🛡️ Moderación y protección",
    "muestra": [
      "!banear",
      "!advertir",
      "!silenciar",
      "!antilink",
      "!antispam",
      "!antiraid"
    ],
    "detalle": "👑 Moderación:\n• !banear / !desbanear @usuario | !baneados | !expulsar @usuario\n• Owner: !banear global @usuario / !desbanear global @usuario | !baneados global\n• !advertir @usuario motivo | !advertencias / !silenciados\n• !silenciar / !quitarsilencio @usuario\n• !resetpuntos @usuario | !resetall | !historial\n• !kick / !add / !tagall / !hidetag (alias rápidos)\n\n🛡️ Protección:\n• !antilink / !antispam / !antiflood / !antipalabras on/off\n• !antibot / !antiraid / !antiaudio / !soloadmins on/off\n• !palabra agregar/quitar [texto] | !palabras"
  },
  "juegos": {
    "titulo": "🎮 Juegos",
    "muestra": [
      "!trivia",
      "!peliculas",
      "!memoria",
      "!ruleta",
      "!perfil",
      "!gaming"
    ],
    "detalle": "🛡️ Gaming en grupos:\n• !gaming | !clanes | !torneos | !eventosgaming | !escuadras"
  },
  "ia": {
    "titulo": "🧠 IA",
    "muestra": [
      "!preguntas:",
      "!resumir:",
      "!traducir:",
      "!codigo:",
      "!analizar:",
      "!proveedor"
    ],
    "detalle": "*Elige el proveedor*\n• !gemini · Gemini\n• !grok · Grok\n• !groq · Groq\n• !glm · GLM\n\n*Modo automático (comandos clásicos)*\n• !preguntas: [pregunta] | !resumir: / !traducir: [texto]\n• !codigo: [descripción] | !explicar: [concepto]\n• !analizar: [texto/situación]\n• !contexto | !limpiarcontexto | !proveedor"
  },
  "musica": {
    titulo: "🎵 Música y canciones",
    muestra: ["!mp3", "!mp4", "!audio", "!ficha", "!letra", "!jamendo"],
    detalle: [
      "*⬇️ Descargas de YouTube*",
      "• !mp3 URL o !audio URL: descarga en MP3.",
      "• !mp4 URL: descarga en MP4, si hay uno disponible hasta 720p.",
      "• !video URL o !yt URL: prioriza MP4, con otros formatos como respaldo.",
      "• !buscar canción título artista: busca el video en YouTube.",
      "• !jamendo Artista | Canción: MP3 de su catálogo si está habilitado y la licencia lo permite.",
      "Descarga solo contenido que tengas permiso de guardar.",
      "",
      "*📝 Letras sin abrir enlaces*",
      "• !letra Artista | Canción: devuelve el texto en el chat.",
      "• !letra lrc Artista | Canción: adjunta el archivo .lrc si tiene tiempos.",
      "• Con cualquiera de los dos formatos puedes usar el enlace de YouTube en lugar de Artista | Canción.",
      "",
      "*📚 Fuentes*",
      "• !ficha Artista | Canción: busca datos en iTunes, con MusicBrainz como respaldo.",
      "• YouTube (yt-dlp): título, artista, álbum y duración si existen.",
      "• iTunes: completa datos de la ficha del MP3, no suministra letras.",
      "• Jamendo: grabaciones independientes con permiso de descarga; no descarga desde Spotify.",
      "• Catálogo local: letras propias, de dominio público o autorizadas.",
    ].join("\n"),
  },
  "multimedia": {
    "titulo": "🎧 Multimedia",
    "muestra": ["!voces", "!voz David", "!voz", "!voz Luna", "!voz lista"],
    "detalle": "*🔊 Voces y notas de voz*\n• !voces · ver CarlFM, David, Bruno y Luna.\n• !voz David: escuchar una muestra.\n• !voz David Hola, equipo: convertir texto en nota de voz.\n• !voz [texto]: usar la voz predeterminada.\n• !voz: [texto]: usar la voz clásica.\n\n🎵 Para descargar música o videos de YouTube, abre *!menu musica*.\n\n*🚧 Aún no disponibles*\n• !imagenes: / !gemini-imagen: [descripción] 🚧\n• !sticker: [descripción] 🚧"
  },
  "utilidades": {
    "titulo": "🛠️ Utilidades",
    "muestra": [
      "!calcular:",
      "!ping",
      "!uptime",
      "!version",
      "!ayuda",
      "!cache"
    ],
    "detalle": "• !calcular: [expresión]\n• !ping | !uptime | !version | !ayuda | !cache"
  },
  "sistema": {
    "titulo": "🖥️ Sistema (Owner)",
    "muestra": [
      "!panel",
      "!diagnostico",
      "!rendimiento",
      "!errores",
      "!apis"
    ],
    "detalle": "• !panel — Panel privado y estado del bot\n• !diagnostico | !apis | !rendimiento | !errores | !eventos\n• !mantenimiento on/off | !apagar / !encender | !reiniciar · Reconecta WhatsApp tras confirmar\n• !archivos / !tree | !verarchivo | !buscararchivo nombre / !buscartexto frase\n• !anunciar texto · Elige un grupo autorizado\n• !backup\n• !debug owner|grupo|admin"
  }
};
const ALIAS = Object.freeze({ chats: "chat", privado: "chat", privados: "chat", "chat privado": "chat", "chats privados": "chat", grupo: "grupos", admin: "administracion", moderador: "moderacion", proteccion: "moderacion",
  juego: "juegos", entretenimiento: "juegos", voces: "multimedia", audio: "musica",
  cancion: "musica", canciones: "musica", "inteligencia artificial": "ia",
  herramientas: "utilidades", owner: "sistema" });

// Las guías explican el flujo sin mezclarlo con el catálogo de comandos.
const GUIAS = {
  chat: {
    uso: "Usa estas herramientas en tu conversación directa con Nexa. Las funciones de grupos se consultan aparte.",
    ejemplos: [
      "!preguntas: ¿Cómo funciona la lluvia? · Haz una pregunta.",
      "!voz Hola, Nexa · Recibe una nota de voz.",
      "!limpiarcontexto · Borra el contexto de este chat.",
    ],
    acceso: "Los controles para ver grupos y enviar anuncios solo aparecen al Owner en privado.",
  },
  grupos: {
    uso: "Consulta las reglas del grupo, mira la actividad y organiza acuerdos.",
    ejemplos: [
      "!reglas · Lee las reglas de este grupo.",
      "!actividad · Consulta la actividad registrada.",
      "!notas · Muestra las notas guardadas en este grupo.",
    ],
    acceso: "Estas opciones se usan desde el grupo. Las reglas y notas se pueden consultar sin administrar Nexa.",
  },
  administracion: {
    uso: "Gestiona la configuración, reglas, horarios y notas de un grupo con Nexa.",
    ejemplos: [
      "!config · Consulta la configuración actual del grupo.",
      "!setreglas texto · Actualiza sus reglas.",
      "!setbienvenida texto · Cambia el saludo de entrada.",
    ],
    acceso: "Solo para el Owner. Consulta esta guía en privado y ejecuta los controles dentro del grupo correspondiente. Para cerrar un grupo o gestionar participantes, Nexa necesita ser administrador del grupo.",
  },
  moderacion: {
    uso: "Protege un grupo y aplica advertencias o restricciones cuando sea necesario.",
    ejemplos: [
      "!advertir @usuario motivo · Registra una advertencia; etiqueta a la persona.",
      "!antilink on · Activa la protección contra enlaces en este grupo.",
      "!palabras · Consulta las palabras de la lista de protección.",
    ],
    acceso: "Las acciones de moderación y los cambios de protección son solo para el Owner. Para borrar mensajes o expulsar miembros, Nexa debe ser administrador del grupo.",
  },
  juegos: {
    uso: "Juega una ronda por chat o consulta las opciones para organizar partidas en grupo.",
    ejemplos: [
      "!trivia · Inicia una pregunta.",
      "!dado · Tira un dado.",
      "!gaming · Muestra las opciones de clanes, torneos y escuadras.",
    ],
    acceso: "Sigue las instrucciones que Nexa mande en cada partida. Las funciones de organización se usan en grupos.",
  },
  ia: {
    uso: "Haz preguntas, resume y traduce texto. Escribe el contenido después de los dos puntos.",
    ejemplos: [
      "!preguntas: ¿Cómo funciona la lluvia? · Envía una pregunta.",
      "!traducir: Traduce al inglés: buen viaje · Indica el idioma de destino.",
      "!proveedor · Consulta los proveedores configurados.",
    ],
    acceso: "Abre !menu ia para elegir proveedor. No compartas datos privados.",
  },
  musica: {
    uso: "Descarga audio o video de YouTube y busca letras de forma independiente, sin volver a descargar la pista.",
    ejemplos: [
      "!mp3 URL · Recibe el audio y después la ficha.",
      "!mp4 URL · Recibe un video en MP4 si ese formato está disponible.",
      "!jamendo Artista | Canción · Busca un MP3 autorizado en Jamendo (si está habilitado).",
      "!ficha Artista | Canción · Consulta nombre oficial, artista y datos disponibles.",
      "!letra Artista | Canción · Lee la letra autorizada en el chat.",
      "!letra lrc Artista | Canción · Recibe el .lrc si hay tiempos sincronizados.",
    ],
    acceso: "Usa un enlace de un solo video y contenido que tengas permiso de guardar. Las letras solo están disponibles si aparecen en el catálogo autorizado.",
  },
  multimedia: {
    uso: "Convierte texto en notas de voz. Las descargas tienen su propio apartado: !menu musica.",
    ejemplos: [
      "!voces · Consulta las voces disponibles.",
      "!voz David Hola, equipo · Genera una nota de voz.",
    ],
  },
  utilidades: {
    uso: "Haz cálculos y comprueba el estado de Nexa.",
    ejemplos: [
      "!calcular: (3 + 5) * 2 · Evalúa la expresión.",
      "!ping · Comprueba si Nexa responde.",
      "!buscar voz · Encuentra comandos por tema o nombre.",
    ],
  },
  sistema: {
    uso: "Revisa el estado de Nexa y diagnostica fallos desde el chat privado del Owner.",
    ejemplos: [
      "!panel · Muestra los controles del bot.",
      "!diagnostico · Revisa el estado del entorno.",
      "!errores · Consulta errores registrados.",
    ],
    acceso: "Solo para el Owner en privado. No compartas credenciales ni datos de sesión en los reportes.",
  },
};

function leerMenu(texto) {
  const original = String(texto ?? "").trim();
  const proveedor = /^!(gemini|grok|groq|glm)$/i.exec(original)?.[1];
  if (proveedor) return { seccion: "ia " + proveedor.toLowerCase() };
  if (!/^(?:!men[uú]|!ayuda|!?nexa)/i.test(original)) return null;
  const limpio = original.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (limpio === "nexa" || limpio === "!nexa") return { seccion: "" };
  const peticion = /^!(menu|ayuda)(?:[ \t]+([^\r\n\u2028\u2029]{1,80}))?$/.exec(limpio);
  if (!peticion || (peticion[1] === "ayuda" && !peticion[2])) return null;
  const seccion = (peticion[2] || "").trim().replace(/^completo(?:[ \t]+|$)/, "");
  const fichaIA = /^(?:ia[ \t]+)?(gemini|grok|groq|glm)$/.exec(seccion)?.[1];
  if (fichaIA) return { seccion: "ia " + fichaIA };
  const id = ["por que", "porque", "por-que"].includes(seccion)
    ? "por-que"
    : Object.hasOwn(ALIAS, seccion) ? ALIAS[seccion] : seccion;
  return peticion[1] === "ayuda" ? { seccion: id, modo: "ayuda" } : { seccion: id };
}

const PROPOSITO_NEXA = "Nexa es un bot de WhatsApp que ayuda a organizar grupos y reúne herramientas útiles en el mismo chat.";
const PAGINA_POR_QUE = [
  "✦ *¿POR QUÉ NEXA?*",
  "*Historia*\nNexa empezó como un bot de WhatsApp con utilidades, juegos y moderación. Lo estamos mejorando para que encontrar y usar un comando en grupo sea más fácil.",
  "*Para qué sirve*\n" + PROPOSITO_NEXA + " Puedes consultar reglas, abrir encuestas, jugar o usar herramientas de música e IA.",
  "*Nuestro compromiso*\n• Los miembros pueden usar las opciones públicas; solo el Owner maneja la administración de Nexa.\n• Si una función no está disponible o no hay una letra de una fuente autorizada, Nexa lo dice en vez de inventarla.\n• Buscamos opciones sin facturación y no activamos servicios de pago sin aprobación.",
  "↩ *!menu* · Volver al inicio",
].join("\n\n");

const SECCIONES_OWNER = new Set(["administracion", "moderacion", "sistema"]);
function visibles(ownerPrivado) {
  return Object.entries(SECCIONES).filter(([id]) => !SECCIONES_OWNER.has(id) || ownerPrivado === true);
}

function generarMenu(seccion = "", { version, ownerPrivado = false, estadoProveedor = () => "sin verificar", modo = "menu", esGrupo = false } = {}) {
  ownerPrivado = ownerPrivado === true && !esGrupo;
  if (seccion === "por-que") return PAGINA_POR_QUE;
  const fichaIA = /^ia (gemini|grok|groq|glm)$/.exec(seccion)?.[1];
  if (fichaIA) {
    const nombres = { gemini: "Gemini", grok: "Grok", groq: "Groq", glm: "GLM" };
    const cmd = "!" + fichaIA;
    return [
      "🧠 *NEXA · " + nombres[fichaIA] + "*",
      "Estado: " + estadoProveedor(fichaIA) + ". Si falla, Nexa no cambia de proveedor.",
      "• " + cmd + " preguntas: ¿Qué es una API?\n• " + cmd + " codigo: ordena una lista\n• " + cmd +
        " voz: explica qué es una API en una frase\n• " + cmd + " amorosa: ¿cómo hablo de mis límites?",
      "También: resumir, traducir, explicar y analizar. La nota de voz se lee localmente con Piper.",
      "Solo envías la consulta actual a ese proveedor. No incluyas datos privados.\n↩ *!menu ia* · Ver los demás",
    ].join("\n\n");
  }
  const permitidas = visibles(ownerPrivado);
  if (!seccion) {
    return [
      "✦ *MENÚ NEXA" + (version ? " v" + version : "") + "*",
      esGrupo ? "👥 *Menú de grupos*" : "💬 *Menú de chats privados*",
      esGrupo ? "Para este grupo: *!menu grupos*. Para usar Nexa en privado: *!menu chat*." :
        "Para esta conversación: *!menu chat*. Para ver opciones de comunidades: *!menu grupos*.",
      "📖 *!menu por que* · ¿Por qué Nexa? Historia y compromisos.",
      "🔎 *!buscar* + palabra · Ejemplo: !buscar música",
      "_Cada sección tiene un listado y una guía con ejemplos._",
      ...permitidas.filter(([id]) => esGrupo ? id !== "chat" : id !== "grupos").map(([id, ficha]) => ["*" + ficha.titulo + "*",
        ficha.muestra.slice(0, 3).join(" · "), ficha.muestra.slice(3).join(" · "), "↳ *!menu " + id + "* · *!ayuda " + id + "*"].join("\n")),
    ].join("\n\n");
  }
  if (SECCIONES_OWNER.has(seccion) && ownerPrivado !== true) return "🔒 Ese apartado es solo para el Owner en su chat privado. Usa *!menu* para ver las secciones públicas.";
  const ficha = permitidas.find(([id]) => id === seccion)?.[1];
  if (!ficha) return "No encontré ese apartado. Usa *!menu* para ver todas las categorías, *!menu grupos* para abrir un apartado o *!buscar* para encontrar un comando.";
  if (modo === "ayuda") {
    const guia = GUIAS[seccion];
    const partes = ["*CÓMO USAR · " + ficha.titulo + "*", guia.uso,
      ["*Ejemplos*", ...guia.ejemplos.map(ejemplo => "• " + ejemplo)].join("\n")];
    if (guia.acceso) partes.push("*Antes de empezar*\n" + guia.acceso);
    partes.push("📋 *!menu " + seccion + "* · Todos los comandos\n↩ *!menu* · Volver a las secciones");
    return partes.join("\n\n");
  }
  const partes = ["*NEXA · " + ficha.titulo + "*"];
  if (seccion === "grupos" || seccion === "chat") {
    partes.push(seccion === "grupos" ? "_Las opciones de este apartado se usan dentro de un grupo._" :
      esGrupo ? "_Esta es la guía del chat directo con Nexa; no muestra controles del Owner._" :
        "_Herramientas para tu chat directo con Nexa._");
  }
  partes.push(ficha.detalle);
  if (seccion === "chat" && ownerPrivado === true && !esGrupo) {
    partes.push("*👑 Solo tú: Owner en privado*\n• !grupos · Mira dónde está Nexa.\n• !anunciar texto · Elige uno o varios grupos autorizados.\n• !anuncioall texto · Confirma un envío general.\n• !menu sistema · Panel y diagnóstico.");
  }
  if (seccion === "grupos") partes.push("↔ *!menu chat* · Herramientas del chat privado");
  // Para no duplicar el menú de minijuegos, el catálogo nativo se agrega al mostrar la página de Juegos.
  if (seccion === "juegos") partes.push(MENU_JUEGOS.split("\n\n_Escribe")[0]);
  if (ficha.detalle.includes("🚧")) partes.push("🚧 = anunciado, aún no disponible en esta versión.");
  partes.push("💡 *!ayuda " + seccion + "* · Ejemplos y permisos\n↩ *!menu* · Volver a las secciones");
  return partes.join("\n\n");
}

function sinTildes(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const TEMAS = {
  chat: "chat privado conversacion directa voz ia",
  grupos: "comunidad encuesta actividad reglas bienvenida eventos",
  administracion: "admin administrar configurar grupos notas horarios",
  moderacion: "administrar proteger seguridad spam expulsar",
  juegos: "entretener trivia jugar",
  ia: "inteligencia artificial traduccion traducir preguntas resumen codigo",
  musica: "canciones audio mp3 mp4 video youtube descarga letras lrc jamendo",
  multimedia: "voz voces notas audio sintesis",
  utilidades: "menu ayuda buscar calcular estado",
  sistema: "owner sistema diagnostico",
};

function buscarEnMenu(consulta, { ownerPrivado = false } = {}) {
  const palabras = sinTildes(consulta).match(/[a-z0-9]+/g)?.slice(0, 6) || [];
  if (!palabras.length) return [];
  const unido = palabras.join(" ");
  const resultados = [];
  const vistos = new Set();
  for (const [seccion, ficha] of visibles(ownerPrivado)) {
    const detalle = seccion === "juegos" ? ficha.detalle + "\n" + MENU_JUEGOS.split("\n\n_Escribe")[0] : ficha.detalle;
    const candidatos = new Map();
    const incorporar = (comando, contexto, preferido = false) => {
      const base = sinTildes(comando);
      if (!candidatos.has(base)) candidatos.set(base, { comando, base, contexto: sinTildes(contexto), preferido });
    };
    const extras = seccion === "utilidades" ? ["!menu", "!buscar"] : [];
    for (const comando of [...extras, ...ficha.muestra]) incorporar(comando, "", true);
    for (const linea of detalle.split("\n")) {
      if (linea.includes("🚧") || (!ownerPrivado && /^\s*•\s*Owner:/i.test(linea))) continue;
      for (const match of linea.matchAll(/![\p{L}\p{N}_-]+:?/gu)) incorporar(match[0], linea);
    }
    const tema = TEMAS[seccion] + " " + seccion + " " + sinTildes(ficha.titulo);
    for (const { comando, base, contexto, preferido } of candidatos.values()) {
      const limpio = base.replace(/^!|:$/g, "");
      const conjunto = limpio + " " + contexto + " " + (preferido ? tema : "");
      if (!palabras.every((palabra) => conjunto.includes(palabra)) || vistos.has(base)) continue;
      vistos.add(base);
      const puntos = limpio === unido ? 100 : limpio.startsWith(unido) ? 60 : limpio.includes(unido) ? 40 : preferido ? 20 : 10;
      resultados.push({ comando, seccion, puntos });
    }
  }
  return resultados.sort((a, b) => b.puntos - a.puntos).slice(0, 6);
}

function responderBusqueda(entrada, opciones = {}) {
  const consulta = String(entrada ?? "").trim();
  if (!consulta) return "🔎 *Buscar en Nexa*\n• !buscar voz · Encuentra comandos.\n• !buscar canción título y artista · Abre una búsqueda en YouTube.";
  if (consulta.length > 96 || /[\p{C}\u2028\u2029]/u.test(consulta)) return "🔎 Escribe una búsqueda corta (máximo 96 caracteres en una línea).";
  const pista = /^(?:canci[oó]n|pista)\s+(.+)$/iu.exec(consulta)?.[1];
  if (pista) {
    const enlace = new URL("https://www.youtube.com/results");
    enlace.searchParams.set("search_query", pista);
    return ["🎵 *Buscar canción en YouTube*", enlace.href, "Cuando encuentres el enlace del video, usa *!audio URL* si tienes permiso de descargarlo."].join("\n");
  }
  const resultados = buscarEnMenu(consulta, opciones);
  if (!resultados.length) return "🔎 No encontré comandos para eso. Prueba *!buscar voz*, *!buscar juegos* o vuelve a *!menu*.";
  return ["🔎 *Comandos encontrados*", ...resultados.map(({ comando, seccion }) => "• " + comando + " · " + seccion),
    "Usa *!menu* + apartado para ver la lista o *!ayuda* + apartado para ver ejemplos."].join("\n");
}

module.exports = { leerMenu, generarMenu, responderBusqueda, SECCIONES, SECCIONES_OWNER };
