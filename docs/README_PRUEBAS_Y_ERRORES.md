# Nexa V5 · Bitácora de pruebas y errores

Usa este archivo para retomar el trabajo con otra IA con acceso autorizado. El [README principal](../README.md) conserva el historial previo y los enlaces al PR. Esta bitácora separa problemas verificados de hipótesis. Añadir fecha, versión, entorno, evidencia, qué cambió y qué queda por hacer. No publicar cookies, números, QR ni credenciales.

## Estado al iniciar esta bitácora

| Área | Verificado | Pendiente |
| --- | --- | --- |
| Menú | Nexa confirmó que el resumen por secciones se muestra en WhatsApp. | Ningún fallo nuevo reportado. |
| WhatsApp | Tras aviso 515 de Baileys al vincular, el candidato se reconectó en unos 11 s. | Confirmar `OWNER` en el candidato antes de probar cookies. |
| Voces | Render generó Ogg Opus mono con las cuatro selecciones Piper y dos voces clásicas. | Una prueba de envío real por cada voz no está documentada. |
| YouTube en Render | `!video`, ref. `0205b3`: `YTDLP_AUTENTICACION` durante metadatos, `modo=anonimo`. No se presentó ninguna cookie y no hubo error TLS en esa línea. | `!soyowner` y `!ytestado` en privado; luego probar con un video autorizado. |
| Cookies | yt-dlp 2026.11.23 y Nexa aceptaron Netscape LF/CRLF con archivos sintéticos; se rechazaron JSON y SQLite. | La validez de la sesión real no está confirmada. |

## 2026-12-05 UTC · Consulta real de YouTube sin descargar

- **Entorno:** computadora de prueba, no el contenedor de Render. Binario `yt-dlp 2026.11.23`, mismo pin que Nexa, con SHA-256 comprobado. Consulta de un video público sin cookies ni descarga. El entorno no tenía Deno disponible, a diferencia del Dockerfile de Nexa.
- **Conexión inicial:** el sitio respondió HTTP 200 con curl. La primera consulta de yt-dlp falló con `CERTIFICATE_VERIFY_FAILED` por una cadena no confiable en el entorno de prueba.
- **Repetición:** con el almacén de confianza del sistema y sin desactivar TLS, yt-dlp llegó a YouTube. YouTube respondió `Sign in to confirm you’re not a bot`; no devolvió metadatos completos. También apareció una advertencia por falta de motor JavaScript en el entorno de prueba.
- **Render:** la consulta de logs no mostró un intento posterior al fallo anónimo ya documentado. No se verificó un error TLS en Render; el error observado allí fue autenticación requerida sin cookies. No se modificó Render ni se probó la sesión privada.

## 2026-12-05 UTC · ¿Son obligatorias las cookies?

- La suite `test_ytdlp_cookies` pasó 25 comprobaciones. Con el extractor simulado aceptando el acceso público, `!yt`, `!video` y `!audio` completaron sus flujos sin `--cookies` cuando no se configuró ningún archivo. Otra prueba verificó que un reto de inicio de sesión en modo anónimo se registra como `YTDLP_AUTENTICACION`, no como un archivo inválido.
- **Conclusión:** Nexa y yt-dlp no exigen cookies en todos los casos. En la consulta real documentada arriba, fue YouTube el que exigió inicio de sesión. No hay un requisito de cookies que quitar del código, y omitirlas otra vez no resuelve ese intento. No se cambiaron código, configuración ni despliegue.

## 2026-12-05 UTC · Revisión de MP3 y navegación del menú

- `!audio URL` elige `bestaudio/best` antes de descargar, convierte a MP3 a 128 kbps y envía el archivo como audio normal de WhatsApp, no como nota de voz. El archivo se elimina al terminar o fallar el envío. Por defecto: máximo 10 minutos y 50 MiB. 
- **Prueba real de conversión:** con yt-dlp 2026.11.23 (hash verificado) y FFmpeg, un archivo AAC sintético servido en loopback se convirtió en MP3 de 128 000 bps y 3,06 s, comprobado con ffprobe. yt-dlp retiró el original. No se usaron cookies ni una canción real de YouTube. Las suites simuladas de cookies y temporales aprobaron 29 comprobaciones.
- **Render:** el último fallo observado sigue siendo `YTDLP_AUTENTICACION` en la consulta anónima. El audio local correcto no prueba que YouTube acepte la sesión ni que WhatsApp reciba una canción real. Probar desde el chat privado del Owner con un enlace autorizado.
- **Menú:** `nexa` y `!menu` agrupan los accesos en dos filas por apartado; `!menu canciones` abre Multimedia, donde se distinguen descargas y notas de voz. Se preservaron los permisos y los límites. El cambio de menú no se desplegó en Render.

## 2026-12-05 UTC · Opciones gratuitas para la IA de texto

- El valor por defecto de Nexa para Groq sigue siendo `llama-3.3-70b-versatile`; [Groq indica que lo retiró](https://console.groq.com/docs/deprecations). Si el propietario ya configuró `GROQ_MODEL`, el valor del entorno tiene prioridad. Primer cambio recomendado: probar `openai/gpt-oss-20b` para respuestas cortas o `openai/gpt-oss-120b` como alternativa de mayor capacidad. Los [límites publicados de Groq](https://console.groq.com/docs/rate-limits) incluyen 30 solicitudes/minuto, 1000/día y límites de tokens para ambos en el plan gratuito.
- [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite): ya tenemos integración Gemini. Existe un nivel sin cargo; Google indica que puede usar datos de ese nivel para mejorar sus productos. Usarlo para pruebas no sensibles, no como respaldo automático de texto privado.
- [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) ofrece 10 000 unidades de cómputo por día en Workers Free. [Qwen3 30B A3B](https://developers.cloudflare.com/workers-ai/models/qwen3-30b-a3b-fp8/) permite una integración REST con clave y modelo fijo. Evaluar español, tiempos y política de datos antes de habilitarlo.
- [OpenRouter Free](https://openrouter.ai/collections/free-models) documenta modelos `:free` con un máximo inicial de 50 solicitudes al día; las opciones y políticas de proveedor pueden variar. Solo lo consideraría como opción manual de pruebas.
- No se hicieron llamadas con credenciales ni se agregó o activó ningún proveedor en esta revisión. Antes de integrar un respaldo, probar con texto sintético y definir qué mensajes pueden enviarse a terceros.

## 2026-12-05 UTC · Comprobación de configuración antes de vincular

- El candidato sigue en `ab650c6`. En los logs consultados, el último fallo de YouTube es `YTDLP_AUTENTICACION` en modo anónimo: no demuestra rechazo de cookies.
- El arranque del candidato actualizado emitirá una línea `NEXA_YOUTUBE_CONFIG` con tres estados: si hay Owner configurado, si el archivo está ausente/no es legible/tiene formato inválido/es válido y que la sesión no se ha probado. No registra teléfonos, contenido ni rutas, no crea copias, no contacta a YouTube y no espera que WhatsApp se vincule.
- Un formato válido no confirma sesión válida ni identidad de WhatsApp reconocida. Si falta Owner, configurar el número remitente; si el archivo falla, corregir Secret Files y la ruta. Si ambos están listos y YouTube todavía rechaza la sesión, renovar solo cookies propias de YouTube siguiendo la guía oficial. No omitir las restricciones de grupo ni usar cookies de terceros.
- Render Free no ofrece una consola SSH para lanzar una consulta autenticada dentro del candidato. La prueba real puede hacerse desde un equipo propio con una copia privada y un video autorizado, sin WhatsApp, o tras vincular con el Owner verificado. Como alternativa para contenido propio, descargar la fuente desde YouTube Studio y convertirla localmente. No se aplicaron cambios a Render ni se leyó el archivo real durante esta revisión.
- Pasaron 50 comprobaciones de arranque/cierre y cookies con datos ficticios. La revisión oficial de versiones confirmó que `2026.11.23` seguía siendo la última versión estable disponible.

## 2026-12-05 UTC · Despliegue del diagnóstico y URL del monitor

- Render confirmó el candidato activo con `1ac54d8`, sin tocar el servicio principal. [`/healthz`](https://nexa.example.invalid/healthz) respondió HTTP 200 y la ruta principal devolvió HTTP 503 por falta de vinculación de WhatsApp. Para un monitor HTTP de UptimeRobot que mida solo el proceso web, usar `/healthz`; el monitor lo configura Nexa.
- El registro de arranque `NEXA_YOUTUBE_CONFIG` informó `owner=no_configurado`, `archivo=formato_invalido` y `sesion=no_probada`. Ese resultado distingue un archivo legible que no pasó la validación de un rechazo remoto de YouTube. Pendiente registrar el Owner en el candidato y sustituir el archivo mediante Secret Files; no se inspeccionaron las cookies ni se cambió ninguna variable.

## 2026-12-05 UTC · Servicio principal y horas de Render

- El servicio principal seguía desplegado con `c36d68e`, pero la ruta principal devolvió HTTP 503 e indicó que WhatsApp no estaba conectado. Sus logs contenían solicitudes de vinculación. La causa de la desvinculación no se confirmó. El hallazgo corresponde al principal, no al candidato. No se reinició, redesplegó ni vinculó ningún servicio.
- El principal y el candidato comparten el cupo de 750 horas mensuales de su workspace en [Render Free](https://render.com/docs/free#free-instance-hours). No mantener los dos despiertos continuamente con monitores. Se avisó a Nexa; no se cambiaron los monitores.

## 2026-12-05 UTC · Reauditoría previa al próximo servicio principal

- **Dependencias:** actualizadas y fijadas en el lockfile: [Baileys 7.0.2](https://github.com/WhiskeySockets/Baileys/releases/tag/v7.0.2) (versión estable de seguridad), libsignal 6.0.1 y [Sharp 0.35.6](https://github.com/lovell/sharp/releases/tag/v0.35.6). Los mínimos de dotenv y ffmpeg-static coinciden con las versiones que ya usaba el lockfile. La instalación limpia y `npm audit --omit=dev` terminaron con cero avisos; importación real, sesión Baileys sintética y pruebas básicas de imagen/FFmpeg pasaron. No hubo vinculación real.
- **Groq:** reemplazado el predeterminado retirado por `openai/gpt-oss-20b` según la [guía de migración](https://console.groq.com/docs/deprecations) y la [API de razonamiento](https://console.groq.com/docs/reasoning). `GROQ_MODEL` sigue teniendo prioridad; quien tenga el identificador retirado escrito en su entorno debe cambiarlo. Validación con respuesta simulada; no se usaron claves reales ni se agregó otro proveedor.
- **Media:** si el MP3 ya se entregó, un fallo del aviso posterior queda registrado sin decir al usuario que falló el archivo. También se bloquea el doble procesamiento del mismo ID entre enlaces cortos, normales y formatos equivalentes, sin cambiar los límites.
- **Verificación:** 718 comprobaciones exitosas y una omitida. El flujo de la imagen candidata ahora se activa también al cambiar el manifiesto o el lockfile. Pendiente una prueba real con un solo servicio: `/healthz`, vinculación, reconocimiento Owner, `!audio` autorizado y una llamada de IA de prueba. El estado de YouTube y la prueba real de vinculación no se dieron por resueltos.
- **Mejoras siguientes:** migrar el adaptador `fluent-ffmpeg` (deprecado) en un cambio aislado y conservar las pruebas de audio; mantener el chequeo de salud separado de la sesión de WhatsApp; diseñar persistencia de sesión antes de depender de Render Free para un bot permanente. No se creó ni desplegó un nuevo principal.

## 2026-12-05 UTC · Voces más naturales y verificación previa a Render

- Docker pasa a [Piper 1.9.0](https://github.com/OHF-Voice/piper1-gpl/releases/tag/v1.9.0), con dependencias y archivos verificados por SHA-256. Los modelos no cambiaron. En Docker, `!voz texto` usa CarlFM por defecto, la opción Piper de menor consumo entre las probadas. David, Bruno y Luna siguen disponibles por nombre. `!voz: texto` reserva eSpeak para quien lo elija; también es el respaldo si falta el modelo o binario predeterminado. Si alguien elige un nombre explícito y falta, Nexa avisa en lugar de sustituirlo.
- Se compararon alternativas: [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) tiene variante española pero aumentaría los componentes; [sherpa-onnx con Davefx](https://k2-fsa.github.io/sherpa/onnx/tts/all/Spanish/vits-piper-es_ES-davefx-medium.html) usa los mismos pesos, no otra voz; [Marcia](https://huggingface.co/bookbot/OptiSpeech-ConvNext-TTS-es-CO-Marcia-v1) es una opción colombiana para un piloto aparte, no un reemplazo directo del motor. No se añadieron esos modelos.
- Instalación de Piper con Python 3.11 y arquitectura del candidato verificada, con los tres modelos y cuatro salidas Ogg Opus mono. La prueba del comando con Node 22.23.5, Piper y FFmpeg reales y WhatsApp simulado pasó para CarlFM y David, incluido borrado de temporales. La suite de Nexa pasó con 722 comprobaciones y una omitida. El Dockerfile ahora corre la prueba del comando sin red durante el build; la imagen completa y vinculación real aún no se probaron aquí.
- `yt-dlp` y Deno conservan sus versiones estables comprobadas. Próximo ciclo, fuera del alcance de V5: QR local, traducción y metadatos/enlaces de Spotify sin descargar audio de Spotify (la [API de Spotify](https://developer.spotify.com/documentation/web-api/reference/get-track) no autoriza esa descarga). No se creó, actualizó ni borró un servicio de Render con este cambio.

## 2026-12-05 UTC · Separación de versiones


## 2026-12-05 21:53 UTC · Un solo servicio activo para Nexa 5.0.0

- Tras la limpieza del workspace se verificó que quedaba un solo servicio. Se reutilizó el candidato gratuito con Docker y despliegue automático desactivado; no se creó un servicio para 5.5.0.
- Se configuró `OWNER` en Render sin modificar las otras variables ni copiar archivos secretos. El despliegue de `a8d620b` quedó `live`; una petición a `/healthz` respondió HTTP 200. La ruta comprueba el proceso web, no WhatsApp.
- Diagnóstico de arranque: `owner=configurado`, `archivo=formato_invalido`, `sesion=no_probada`. No se observaron registros de aplicación de nivel error en la consulta inicial. El archivo no pasó la validación local, por lo que aún no se puede atribuir el fallo a la cuenta o a YouTube.
- Pendiente: vincular WhatsApp, confirmar `!soyowner` y `!ytestado` en privado, reemplazar el archivo secreto por un Netscape válido de YouTube y probar `!audio` con contenido autorizado. No compartir códigos de vinculación, números ni cookies en esta bitácora.

## 2026-12-06 · Revisión después de vincular el WhatsApp dedicado

- A las 11:32 a. m. de Colombia apareció `515` durante la vinculación. Nexa abrió conexión a las 11:33 a. m. Hubo reintentos de sincronización por claves todavía no disponibles; después Baileys recibió las claves y registró sincronizaciones satisfactorias. En la ventana revisada no se observó que esos reintentos bloquearan los comandos. No borrar la sesión por el aviso aislado.
- `!video` (11:35 a. m., ref. `2725b5`) y `!audio` (11:39 a. m., ref. `265d50`) fallaron en `preparar_cookies`, modo `cookies`, con `YTDLP_COOKIES_FORMATO`. Esta validación ocurre antes de invocar yt-dlp. El diagnóstico no distingue todavía entre cabecera/columnas, dominios mezclados, límite de tamaño u otro incumplimiento del formato y no prueba la vigencia de una sesión.
- Siguiente prueba: exportar únicamente cookies del dominio de YouTube en texto Netscape UTF-8 desde una sesión propia. No usar el volcado completo del navegador. El [FAQ oficial](https://github.com/yt-dlp/yt-dlp/wiki/FAQ#how-do-i-pass-cookies-to-yt-dlp) documenta Firefox y Chrome; el [apartado de YouTube](https://github.com/yt-dlp/yt-dlp/wiki/Extractors#exporting-youtube-cookies) explica la exportación de una sesión aislada. Opera GX no queda identificado como causa. Reemplazar el archivo secreto, coordinar su aplicación en Render, ejecutar `!ytestado` en privado y luego probar `!audio` con contenido autorizado. No se tocaron credenciales ni el servicio para esta revisión.

## 2026-12-06 · Descarga con Firefox, ficha de canción y reacciones

- Nexa informó que pudo descargar el video tras reemplazar el archivo con una exportación de Firefox. El arranque de Render a las 12:27 p. m. de Colombia registró `owner=configurado`, `archivo=formato_valido`, `sesion=no_probada`; la ventana posterior revisada no muestra otro `YTDLP_COOKIES_FORMATO`. La conexión de WhatsApp abrió; el comprobante de recepción sigue siendo la prueba del usuario, porque la versión desplegada no registraba entregas correctas.
- Nexa reacciona al mensaje del comando después de los filtros comunes y del límite de uso: 🎬 video, 🎵 audio, 🎙️ voz, 📋 menú, 🎮 juegos, 🤖 IA, 🛡️ moderación y 📩 para otros. No reacciona a conversaciones normales; una reacción no implica permisos ni que el comando haya terminado. Si WhatsApp no entrega la reacción, el comando sigue.
- `!yt`, `!video` y `!audio` muestran título, artista, álbum y duración si YouTube los aporta en los [campos de yt-dlp](https://github.com/yt-dlp/yt-dlp/blob/master/README.md#output-template). No identifica al canal como artista ni inventa datos. El video lleva la ficha adjunta y el MP3 la recibe en un mensaje posterior. `NEXA_MEDIA_ENTREGADA` registra solo el tipo, el comando y si el intento fue anónimo o con cookies; no registra URL, título, teléfono ni credenciales.
- [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) queda como complemento futuro para registros con coincidencia verificable, no como requisito de la descarga. [LRCLIB](https://lrclib.net/docs.txt) ofrece búsqueda de letras, pero el acceso a la API no acredita redistribución por WhatsApp. [Musixmatch](https://github.com/musixmatch/musixmatch-sdk) requiere verificar licencia, clave y costo. Ningún proveedor externo se activó ni se enviaron consultas de usuarios a uno nuevo.
- Pruebas dirigidas en Node 22.23.5: 32 comprobaciones, incluyendo el registro tras entrega, la reacción, la ficha de audio/video y regresiones de cookies y temporales, con WhatsApp simulado. No se ha probado el cambio en producción ni se ha redesplegado Render.

## 2026-12-06 · Cierre de 5.0.0: avisos y búsqueda

- Los comandos reciben una reacción temática. Las descargas y la IA envían una tarjeta breve de progreso sin bloquear la ejecución si falla el aviso. Las voces la muestran si la síntesis tarda; las respuestas rápidas no duplican el mensaje con avisos de espera. Las fotos de ejemplo se usaron como referencia de interacción, no se copiaron logos ni contenido de otro bot.
- El menú compacto conserva los accesos por categoría y ahora dirige a `!buscar`. El buscador ordena coincidencias, admite tildes, oculta el panel privado al público y ofrece un enlace de YouTube para una pista buscada por nombre. No hay un proveedor musical nuevo ejecutándose detrás del comando.
- Suite completa sobre el código de la rama de trabajo en Node 22.23.5 y con WhatsApp simulado: 734 aprobadas, 0 fallos, 1 omitida y 137 archivos JavaScript sin errores de sintaxis. Los dobles de prueba separan las reacciones de las respuestas; una prueba recorre el despachador, verifica la clave de reacción, la respuesta y que no se reaccione al mensaje normal.

## 2026-12-06 · Primer intento de despliegue del cierre

- El build de Render de `8f64d48` generó las seis muestras locales Ogg/Opus mono, pero se detuvo en el comprobador del comando `!voz`: esperaba exactamente un mensaje y recibió el aviso de espera más la nota de voz. El despliegue anterior no se sustituyó.
- El comprobador ahora exige exactamente una nota de voz como último mensaje y permite un único aviso previo, en el mismo chat; se conservan las comprobaciones reales de Ogg/Opus, mono, 48 kHz y limpieza. No se cambió el código del bot ni se desactivó la prueba. Esta revisión aún debe pasar el build completo de Render.

## 2026-12-06 · Cierre activo en Render

- Segundo build aprobado en `5022949`: comprobó seis voces locales y las notas de CarlFM y David con audio real y WhatsApp simulado. El único servicio de 5.0.0 quedó `live`; `/healthz` respondió 200. La raíz respondió 503 y el log mostraba espera de vinculación de WhatsApp. No se cambió la configuración de cookies y el arranque registró formato válido, no validez de la sesión en YouTube.

## 2026-12-06 · Groq listo en código y documentación de avances

- Se confirmó que Nexa ya incluye Groq y usa `openai/gpt-oss-20b` por defecto. El servicio de Render aún no tenía una variable `GROQ_KEY` propia; no se creó ni subió una clave sin acceso de cuenta y no se redesplegó.
- Se agregó la guía de activación al README de `main` y al de la rama de trabajo. El README de entrada resume los avances verificados del cierre (reacciones, avisos, búsqueda, fichas, pruebas y despliegue) y pide documentar también los resultados positivos junto con los errores.

## 2026-12-06 · Estado de comandos y sesión de YouTube

- En Render, `!video` falló a la 1:22 p. m. de Colombia (ref. `e9b309`) durante la consulta de metadatos, en modo `cookies`, con `YTDLP_COOKIES_SESION`. No fue un rechazo de formato o permisos: el archivo pasó la validación local. Nexa observó el fallo después de cerrar Firefox; los logs no prueban que cerrarlo invalidó la sesión. No hace falta mantener Firefox abierto para que Render lea un archivo ya subido.
- Para una nueva prueba, seguir la [guía oficial de exportación de yt-dlp](https://github.com/yt-dlp/yt-dlp/wiki/Extractors#exporting-youtube-cookies) para una sesión privada propia y exportar solamente `youtube.com` en Netscape. Guardar solo en Secret Files de Render. Con la ventana ya cerrada, confirmar `!ytestado` y repetir en privado con un video corto autorizado. El diagnóstico local no garantiza la vigencia de la sesión. No se inspeccionaron ni cambiaron cookies.
- Las descargas, la voz y las consultas de IA reaccionan al mismo mensaje con ⏳ y luego ✅ por resultado entregado o ❌ por error. Si faltan datos de descarga o la IA no está configurada, puede mostrarse ❌ directamente. La IA distingue éxito de error por el resultado del proveedor, no por el emoji que aparezca en su texto. El menú y los comandos rápidos conservan su reacción temática.
- Suite completa en Node 22.23.5: 740 comprobaciones aprobadas, una omitida. Las pruebas dirigidas verifican el orden de las reacciones, el mismo mensaje, rechazo de sesión simulado, éxito y falla de IA, voz y comandos rápidos. No se desplegó el cambio ni se probó esta interfaz en WhatsApp real.

## 2026-12-06 · Despliegue de reacciones en Render

- Render publicó `58958c3` en el candidato a la 1:51 p. m. de Colombia. `/healthz` respondió `200` y `/` respondió `503`: el servicio está arriba, pero WhatsApp aún no estaba conectado en la comprobación.
- No se editaron las variables ni los archivos secretos. Nexa aplicará su archivo de cookies; después, queda pendiente vincular WhatsApp y validar ⏳ → ✅ o ❌ en un mensaje real, además de probar una descarga autorizada de YouTube.

## 2026-12-06 · Reacciones por situación, ayuda por secciones y ficha musical

- Nexa confirmó que las nuevas cookies de YouTube funcionan. No se cambiaron los secretos ni se reinició Render en este trabajo.
- WhatsApp reemplaza la reacción del mensaje original con una pareja temática por tarea. Se distinguen entrada/configuración (⚠️), acceso bloqueado (🚫), límite temporal (⌛) y fallo general (❌). La ficha adicional no convierte un audio ya entregado en un fallo.
- `!menu SECCIÓN` lista comandos y `!ayuda SECCIÓN` explica cómo usarlos. Los menús muestran los accesos a ambos; la sección de sistema conserva la restricción a Owner en privado.
- `!audio` entrega el MP3 y limpia el archivo temporal antes de consultar catálogos. Datos musicales de canciones públicas identificadas se cotejan por título, artista y duración con [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) y [LRCLIB](https://lrclib.net/docs), con un tope de 3 s para la ficha y sin reintentos. Se descartan coincidencias ambiguas. Se comparte el enlace a la letra, nunca su texto. Si no coincide o no responde, se envía la ficha básica. `NEXA_MUSIC_CATALOG=off` desactiva los catálogos.
- Suite simulada en Node 22.23.5: 752 comprobaciones aprobadas, una omitida; 144 archivos JavaScript sin error de sintaxis. Prueba directa con una pista pública de ejemplo: LRCLIB devolvió un enlace válido y MusicBrainz devolvió HTTP 403 desde el entorno de prueba, sin afectar la consulta a LRCLIB. Falta verificar MusicBrainz y las reacciones en Render y WhatsApp. No se desplegó esta rama.

## 2026-12-06 · Letra en WhatsApp, sin enlaces

- A petición de Nexa, se reemplazó la propuesta aún no desplegada de MusicBrainz y LRCLIB. La ficha conserva los metadatos que ya da yt-dlp. No consulta catálogos externos.
- Después del MP3, la ficha incluye la letra en texto si existe una coincidencia autorizada en el catálogo local. Si falta archivo, datos o coincidencia, conserva la ficha sin letra. Vea el [formato del catálogo](LETRAS_NEXA.md). No se incluyó ninguna letra comercial ni se cambió Render.
- Suite en Node 22.23.5: 750 comprobaciones aprobadas, una omitida. En WhatsApp simulado se envió el MP3 antes que la letra, no se emitieron enlaces y no hubo consultas externas. Falta cargar un catálogo autorizado y verificar el flujo en WhatsApp tras el próximo despliegue.

## 2026-12-06 · Ficha real en WhatsApp y monitor de Render

- Render confirmó un despliegue manual de `fe054ef`. Las capturas de prueba muestran el audio y el video entregados y una ficha básica con título y duración. No se observó una letra. Se verificó por nombre que Render todavía no tiene `NEXA_LYRICS_FILE`; no se consultaron valores de variables ni se editaron secretos.
- Para distinguir información faltante, la ficha separa el canal del artista. El catálogo local acepta un identificador de video opcional y exacto, incluso si faltan etiquetas del artista. En coincidencias autorizadas también completa título, artista y álbum cuando corresponda, sin consultas externas.
- Nexa pidió revisar UptimeRobot en cada configuración de Render: conservar un solo monitor HTTP por servicio en `/healthz`, sin duplicar. La sesión de UptimeRobot todavía no está disponible para verificar el monitor actual.
- Suite en Node 22.23.5: 751 aprobadas, una omitida y 144 archivos sin errores de sintaxis. El candidato respondió HTTP 200 en `/healthz`. Los cambios de ficha y catálogo por ID no se han desplegado.

## 2026-12-06 · Monitor HTTP del candidato confirmado

- UptimeRobot tenía un solo monitor del candidato, en la ruta raíz. Se actualizó ese mismo monitor a `/healthz` sin duplicarlo y se verificó que UptimeRobot guardó la nueva URL. Conserva sus comprobaciones cada 5 minutos y la configuración de alertas. No se modificó ni se reinició Render.

## 2026-12-06 · Catálogo musical y APIs de IA

- `!audio` entrega el MP3 primero. La [búsqueda oficial de iTunes](https://performance-partners.apple.com/search-api) completa metadatos para pistas públicas identificadas, sin devolver enlaces, carátulas, fragmentos ni letras. Tiene tope de 3,2 s, una consulta cada 3,3 s y conserva la ficha básica si falla. Consulta real con el catálogo de Colombia: una pista pública de prueba devolvió género y año de edición. Las letras locales autorizadas no cambiaron y Render aún no tiene el catálogo configurado.
- Groq ya tiene una variable de clave guardada en Render. No se comprobó una respuesta nueva en WhatsApp en esta revisión ni se rotó la clave. Google AI Studio está accesible; el único proyecto importado visible era uno de VS Code. No se creó otro proyecto ni se configuró facturación sin autorización. DeepSeek tiene saldo de API cero; no se recargó ni se activó.
- Se prepara Gemini para enviar la clave en el encabezado de autenticación, no en la URL. La prueba de texto e imagen usa una credencial ficticia, no una clave del usuario.
- Suite completa en Node 22.23.5: 757 aprobadas, una omitida, 149 verificaciones de sintaxis. No se desplegó ni se editaron variables de Render; aplicar los cambios en un solo despliegue cuando corresponda.

## 2026-12-06 · Creación de Gemini bloqueada

- Con autorización para crear un proyecto separado sin facturación, Google AI Studio rechazó `Nexa`: `Failed to create project. The request is suspicious.` No se generaron claves, no se habilitó facturación y no se cambió Render. Groq conserva su configuración. El uso de un proyecto existente queda sujeto a aprobación y a verificar su nivel gratuito.
- Con autorización para usar `VS Code` solo si era gratuito, se confirmó `Nivel gratuito` en AI Studio. Google rechazó generar la clave: `Failed to generate API key, The request is suspicious.` El borrador en Render se descartó sin guardar; Gemini quedó sin activar y Groq intacto.

## 2026-12-06 · Preparación del siguiente despliegue

- Se guardó `GEMINI_MODEL=gemini-3.1-flash-lite` en el candidato sin desplegar y se comprobó que `GEMINI_KEY` todavía no figuraba. La rama de GitHub contiene la mejora musical; Render sigue en `fe054ef`. No se editaron cookies ni la clave de Groq.
- UptimeRobot confirmó el monitor del candidato activo en `/healthz` con una revisión reciente y una frecuencia de 5 minutos. No se duplicó el monitor ni se reinició el servicio.

## 2026-12-06 · Ficha musical y configuración de Gemini desplegadas

- La clave y el modelo estaban en las filas correctas, pero aún en edición. Se guardaron sin mostrar la clave y se verificó por nombre que quedaron `GEMINI_KEY` y `GEMINI_MODEL`. El modelo se comprobó como `gemini-3.1-flash-lite`. No se cambió la clave de Groq ni las cookies.
- Render marcó `1641cf2` activo a las 4:08 p. m. de Colombia. `/healthz` respondió `200`; `/` respondió `503` mientras faltaba vincular WhatsApp. UptimeRobot conserva su monitor en `/healthz`. Queda probar la ficha de una pista pública en WhatsApp y verificar una respuesta real de Gemini; `!proveedor` solo indica si la variable se detecta y Groq sigue siendo el proveedor de texto prioritario.

## 2026-12-06 · Menú de música y letras a pedido

- Render registró WhatsApp conectado a las 4:14 p. m. de Colombia y un video entregado en modo cookies a las 4:17 p. m. en la revisión `1641cf2`. No es una prueba de las funciones nuevas. Render sigue sin `NEXA_LYRICS_FILE`.
- `!menu musica`, `!menu canciones` y `!ayuda musica` separan descargas y letras de las voces. `!mp3` reutiliza la descarga de audio; `!mp4` solicita exclusivamente MP4 hasta 720p, con el mismo selector en la consulta y en la descarga. `!video` conserva su alternativa de otros formatos.
- `!letra Artista | Canción` devuelve texto en WhatsApp y `!letra lrc Artista | Canción` adjunta el archivo sincronizado si lo tiene. La búsqueda también acepta el enlace de YouTube, sin descargar ni hacer consultas externas. Descarta coincidencias ambiguas y no inventa tiempos.
- Fuentes activas en el código: metadatos de yt-dlp, iTunes para complementar la ficha del MP3 y catálogo autorizado local para letras. [Guía y comparación de proveedores](LETRAS_NEXA.md). No se añadió Spotify para descargas ni se activaron servicios externos nuevos.
- Suite en Node 24.22.3: 760 comprobaciones aprobadas, una omitida y 150 archivos JS sin errores de sintaxis. Incluye despachador de WhatsApp simulado, entrega de texto y archivo LRC, ausencia de catálogo, selector MP4 estricto y rechazo de resultados no MP4. No se desplegó ni se cargaron letras reales.

## 2026-12-06 · MP3 autorizados de Jamendo

- Se agregó `!jamendo Artista | Canción` y la selección por URL canónica de una sola pista. Entrega el MP3 en WhatsApp con artista, fuente y licencia, únicamente si el artista habilitó la descarga y la licencia está admitida. YouTube no cambia; un enlace de Spotify recibe una explicación y no dispara otra descarga.
- Una consulta y una descarga acotadas, una operación concurrente, sin archivos temporales. Se rechaza cualquier redirección, host inesperado, coincidencia ambigua o MP3 que no supere los controles. Una comprobación HEAD al CDN documentado respondió con nombre de adjunto MP3 y tipo `text/html`; el cliente maneja esa combinación solo si el adjunto tiene cabecera MP3 válida.
- Se intentó una consulta oficial de solo lectura con el ID de muestra de Jamendo y la API devolvió código 11, aplicación suspendida. La integración no queda activada con ese ID. Falta configurar un ID propio para hacer la prueba real. Ver [activación](JAMENDO_NEXA.md).
- Suite en Node 24.22.3: 766 comprobaciones aprobadas, una omitida. Con WhatsApp simulado se confirmó permiso/licencia, rechazo de versiones distintas, límites, créditos y entrega de MP3. No se desplegó en Render ni se modificaron credenciales.

## 2026-12-06 · Despliegue del menú musical y Jamendo

- Render marcó `3e26354` activo a las 5:22 p. m. (Colombia). Se verificó que ambas variables de Jamendo existen, sin leer valores. Se lanzó un solo despliegue y no se modificó UptimeRobot ni se tocaron las cookies de YouTube.
- Pendiente volver a vincular WhatsApp y verificar `!menu musica`, un `!jamendo` autorizado y la descarga de YouTube. El estado `live` no prueba que Jamendo acepte el Client ID. Render no tenía configurado el catálogo de letras.

## 2026-12-06 · Ficha por título y artista con respaldo

- Las consultas públicas al catálogo iTunes CO no devolvieron coincidencias exactas para los dos ejemplos. MusicBrainz respondió HTTP 403 desde el entorno de prueba. No se verificó ese acceso desde Render.
- `!ficha Artista | Canción` busca primero en iTunes y después en MusicBrainz; si ambos fallan, puede usar las fichas verificadas de «LNMLDM» y «444 (Remix)». No descarga media ni devuelve una letra; `!letra` ahora explica cómo pedir los datos si no hay catálogo o coincidencia.
- Se pasó la suite simulada y se probó además el despachador con iTunes simulado en HTTP 503 y MusicBrainz entregando la ficha. Se confirmó en los logs de la versión anterior que WhatsApp volvió a vincularse y que hubo entregas de multimedia; eso no prueba el nuevo comando. Sin cambios de variables ni nuevo despliegue en Render.

## 2026-12-06 · Despliegue de fichas con respaldo

- Render confirmó `96ecdad` activo a las 10:35 p. m. (Colombia). Se desplegó una sola vez y no se cambiaron variables, cookies ni monitores. Falta comprobar `!ficha` desde WhatsApp después de vincular de nuevo.

## 2026-12-06 · Datos de edición inspirados en Mornye

- Se revisó el registro de extensiones como referencia de campos, sin instalar paquetes ni cambiar proveedores de letras. `!ficha` muestra fecha, pista y disco si iTunes identifica la edición; conserva el respaldo de MusicBrainz y las fichas verificadas.
- Apple Lookup CO devolvió para «444 (Remix)» la fecha 2025-10-31, pista 1 de 1 y disco 1 de 1. El comando usa ese ID exacto y valida título y artista. En pruebas dirigidas se verificaron también la salida de WhatsApp simulada, el respaldo y la omisión de campos inconsistentes. No se desplegó en Render.

## 2026-12-06 · Despliegue de datos de edición

- Render marcó activa la revisión `8ca3747` a las 10:40 p. m. de Colombia. No se cambiaron cookies, variables ni monitores. Pendiente la comprobación de `!ficha Yan Block | 444 remix` en WhatsApp real.

## 9 de diciembre de 2026: grupos, enlaces y proveedores

- En Render, `8ca3747` completó la ventana de revisión de 48 horas sin reinicios registrados del servicio. WhatsApp tuvo ocho cortes de 6–7 s con reconexión automática. `!ficha` se verificó en el chat. En esa ventana no se registraron entregas de YouTube o Jamendo; un `!mp4` fue rechazado al interpretar la URL, antes de usar yt-dlp.
- La corrección valida las entradas de descarga antes de anunciar progreso y registra códigos separados para URL inválida, sitio no admitido o playlist, sin datos del chat. El menú público de grupos no publica controles de administración. Solo Owner puede ejecutar esos controles de Nexa; no se cambió la moderación automática ni el consentimiento nativo de anuncios.
- Letras: Musixmatch es de pago y no permite adjuntos `.lrc`; LyricFind sigue pendiente. [SyncPower](https://syncpower.jp/ja/news/2026/0805/1) es un respaldo por investigar, sin cobertura, precio ni permiso de WhatsApp confirmados. No se activó un proveedor nuevo.
- IA: [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) es el candidato gratuito prioritario. [OpenRouter Free](https://openrouter.ai/collections/free-models/) tiene una cuota menor y condiciones según el proveedor. No se añadieron claves. Nexa usa el primer proveedor configurado y todavía no cambia automáticamente a otro si falla.
- Pruebas con WhatsApp simulado: administrador nativo y Admin2 reciben una denegación; el Owner conserva el cambio de reglas, los demás pueden leerlas y la moderación automática sigue actuando. Nueve escenarios de recepción de enlaces sin red verificaron el rechazo temprano, la normalización y la entrega simulada.
- Este cambio queda para pruebas en GitHub. No activa proveedores, no despliega en Render ni inicia 5.5.0.


## 2026-12-09 UTC · ¿Por qué Nexa?

- La portada de `!menu` explica la función principal del bot. `!menu por que` abre una página pública de historia, propósito y compromisos, sin exponer controles del Owner.
- Prueba dirigida en Node.js: 6 comprobaciones aprobadas, sin fallos. Se cubren alias y tildes, el acceso desde la portada y las restricciones existentes. Sin prueba en WhatsApp real ni cambios en Render.


## 2026-12-09 UTC · Respaldo web para !letra

- Si no hay letra autorizada, se ofrece un enlace de Google sin vista previa y sin solicitudes automáticas. Para nombres usa artista y título; para enlaces de YouTube solo el ID validado. El catálogo conserva prioridad, incluso cuando tiene texto pero no LRC.
- Prueba dirigida en Node.js: 3 escenarios aprobados (consulta válida sin catálogo, eliminación de rastreadores y prioridad del catálogo). Sin prueba en WhatsApp real ni cambios en Render.


## 2026-12-10 UTC · Nombres de búsqueda para el respaldo de letras

- `!letra Jam Block | 444 remix` busca «Yan Block 444 (Remix) letra»; `!letra Hades 66 | La Noche Más Linda del Mundo` busca «Hades66 LNMLDM letra». Se reutilizan los alias de `!ficha` solo para armar la búsqueda cuando falta una letra en el catálogo. El título largo es un alias de búsqueda, no una expansión oficial confirmada.
- Node: 14 comprobaciones dirigidas, cuatro de letras y diez de fichas. Se preservaron el original «444», otros artistas, las coincidencias del catálogo, el ID de YouTube sin rastreadores y el aviso de resultado no verificado. No se consultó Google ni se cambió Render; no hay un proveedor nuevo.
