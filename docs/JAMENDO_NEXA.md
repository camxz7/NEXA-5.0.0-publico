# MP3 autorizados de Jamendo en Nexa

`!jamendo Artista | Canción` busca una coincidencia exacta. Si aparecen varias versiones, usa `!jamendo https://www.jamendo.com/track/ID` con el enlace de la pista. Nexa adjunta el MP3 al chat; el enlace de la fuente y la licencia acompañan el archivo como atribución, no como requisito para abrirlo.

## Activar en el candidato de Render

1. Si el servicio es **no comercial**, registra una aplicación de solo lectura en el [portal de Jamendo](https://devportal.jamendo.com/) y revisa los [términos de la API](https://devportal.jamendo.com/api_terms_of_use). No uses el identificador público de la documentación.
2. En las variables del servicio configura `NEXA_JAMENDO_NONCOMMERCIAL=1` y `JAMENDO_CLIENT_ID` con tu propio identificador. No se necesita OAuth ni `client_secret`. No pegues el identificador en WhatsApp ni lo subas a GitHub.
3. Si Render ofrece **Save only**, úsalo hasta que estés listo para aplicar toda la versión. El candidato gratis puede pedir otra vinculación de WhatsApp al desplegar. No es necesario cambiar las cookies de YouTube.
4. Tras vincular, prueba una pista con descarga habilitada y licencia compatible. Deben llegar los créditos y el MP3. Prueba también una canción sin permiso y confirma que no se adjunta audio. Con `NEXA_JAMENDO_NONCOMMERCIAL=0` (valor predeterminado) el comando no consulta Jamendo.

## Alcance

- Solo pistas con `audiodownload_allowed: true` y CC BY, BY-SA, BY-NC o BY-NC-SA 3.0/4.0. Nexa no recorta ni convierte el MP3, y no descarga archivos desde un enlace de audio indicado por el usuario. Para usos comerciales no habilites esta configuración; la licencia de la pista y el permiso de uso de la API son cosas distintas.
- Una descarga a la vez, máximo 8 MiB o 10 minutos y sin guardar archivos en disco. Si no hay coincidencia única, Nexa no baja una versión parecida. Jamendo recibe título y artista, o el ID de la pista; no recibe el chat, el teléfono ni las cookies de YouTube.
- El proveedor puede devolver un encabezado incorrecto para un adjunto. El bot comprueba la procedencia, la extensión declarada si el encabezado no es de audio, el tamaño y la cabecera MP3 antes de enviarlo.
- Spotify no se usa para extraer archivos ni para sustituir pistas automáticamente. YouTube mantiene sus comandos y reglas anteriores.
- El ID de prueba de la documentación respondió «aplicación suspendida» en la consulta real. El flujo se verifica con un proveedor simulado hasta poder probarlo con un ID propio.
