# Letras en el chat de Nexa

`!audio URL` envía el MP3 primero. Después, la ficha muestra título, artista, álbum, canal y duración cuando están disponibles. Si el catálogo local identifica la canción, la letra aparece como texto en esa misma ficha. No se abre ningún enlace ni se consultan servicios externos para obtener letras. Para pistas públicas con título, artista y duración suficientes, la búsqueda de iTunes solo puede completar metadatos (álbum, género o año de la edición). No recibe URL de YouTube, letras, cookies ni información del chat. Si no hay una coincidencia local clara, llega la ficha sin letra. Usa `NEXA_MUSIC_CATALOG=off` para desactivar la búsqueda de metadatos sin quitar las letras locales.

## Buscar una letra sin descargar la canción

- `!menu musica` o `!menu canciones` lista las descargas, letras y fuentes; `!ayuda musica` muestra ejemplos.
- `!letra Artista | Canción` entrega la letra como mensaje. `!letra lrc Artista | Canción` adjunta un `.lrc` cuando el catálogo tiene tiempos sincronizados.
- También puedes usar `!letra https://youtu.be/ID` o `!letra lrc https://youtu.be/ID` con el enlace real. La consulta por ID solo usa una coincidencia exacta del catálogo. La de artista y título requiere una coincidencia única; si hay varias versiones, usa el enlace de la versión correcta.
- Estos comandos no descargan audio ni usan cookies. Si falta una coincidencia autorizada, envían un enlace opcional de búsqueda en Google (artista y canción, o solo el ID de YouTube), sin vista previa, consultas automáticas ni copia de resultados. Google recibe la búsqueda solo si la persona abre el enlace. Si hay texto autorizado pero faltan tiempos, Nexa indica cómo pedir el texto en el chat en vez de inventarlos.

## Información aunque la letra no esté disponible

`!ficha Artista | Canción` no descarga ni muestra letras. Busca primero en iTunes, luego en MusicBrainz; solo usa coincidencias verificables. Las dos fichas de respaldo se verificaron con [Apple Music para 444 (Remix)](https://music.apple.com/us/song/1847491295) y [la publicación del artista para LNMLDM](https://audiomack.com/hades66/song/lnmldm-4633898). Prueba `!ficha Yan Block | 444 remix` o `!ficha Hades66 | La Noche Más Linda del Mundo`. Estos catálogos reciben solo los términos del comando; no reciben una URL de YouTube ni el resto del chat. `NEXA_MUSIC_CATALOG=off` desactiva la consulta. La ficha automática después de una descarga conserva el flujo anterior.

## Agregar un catálogo al servicio de pruebas

1. Crea un archivo de texto UTF-8 llamado `letras-nexa.json`. Usa el siguiente ejemplo como plantilla; la canción y los versos del ejemplo son ficticios.
2. En Render, súbelo a **Secret Files**, separado del archivo de YouTube. Configura `NEXA_LYRICS_FILE=/etc/secrets/letras-nexa.json`. En local, usa la ruta a tu propio archivo.
3. Aplica la configuración en el próximo despliegue. Prueba en privado con un audio autorizado que traiga el título y artista declarados. No es necesario editar las cookies.

```json
[
  {
    "titulo": "Luz de papel",
    "artista": "Autor de prueba",
    "album": "Prueba",
    "idVideo": "AAABBBCCCDD",
    "duracion": 142,
    "licencia": "propia",
    "letra": "Escribo una estrella.\n\nLa guardo en el papel.",
    "lrc": "[00:02.00]Escribo una estrella.\n[00:06.00]La guardo en el papel."
  }
]
```

- Incluye solo letras propias, de dominio público o que tengas permiso para compartir con todos los usuarios que puedan pedirlas en Nexa, incluidos grupos. Usa `propia`, `dominio-publico` o `autorizada` en `licencia`. Esa etiqueta no sustituye el permiso.
- `album` es opcional. `duracion` se expresa en segundos; debe coincidir con la pista dentro de 3 segundos. `idVideo` es opcional: son los 11 caracteres de YouTube, sin pegar la URL completa. Si lo incluyes, la letra se asocia solo a ese video aunque YouTube no informe artista o duración; también puede completar el artista y álbum en la ficha. No repitas un mismo ID. Sin `idVideo`, usa los nombres oficiales y la duración. Si el extractor no informa el artista y no hay ID exacto, Nexa muestra el canal cuando está disponible, sin presentarlo como artista.
- Hasta 200 canciones y 256 KiB por archivo; hasta 3.600 caracteres de letra por canción. Si la misma pista coincide con más de una entrada, no se publica ninguna letra.
- No incluyas claves, enlaces ni datos privados. No subas un catálogo real al repositorio. Si no configuras el archivo, las descargas y las fichas siguen funcionando.

## Qué fuentes se usan

| Fuente | Qué aporta |
| --- | --- |
| YouTube vía yt-dlp | Audio MP3 y video MP4 si hay un formato disponible. Título, artista, álbum, canal y duración si el extractor los trae. |
| [iTunes Search](https://performance-partners.apple.com/search-api) | Datos de la ficha del MP3, no letras ni archivos de audio. |
| Catálogo local | Texto y tiempos de letras que el Owner tiene permiso de compartir. |
| [Musixmatch](https://github.com/musixmatch/musixmatch-sdk) | Opción futura: verificar licencia, costos y permiso específico para compartir texto y adjuntos en WhatsApp. No se activó. |
| [Spotify](https://developer.spotify.com/documentation/web-api/reference/get-track) | Su API admite metadatos pero no facilita descargar su catálogo. No se añadió un descargador. |
| [Jamendo](https://developer.jamendo.com/v3.0/tracks/file) | Fuente opcional de MP3, apagada por defecto; ver [activación y licencias](JAMENDO_NEXA.md). No suministra letras a Nexa. |

El campo opcional `lrc` admite una marca `[mm:ss.xx]` o `[mm:ss.xxx]` al inicio de cada línea, en orden y dentro de la duración de la pista (con 3 segundos de margen). Máximo 200 líneas y 7.200 caracteres. Si los tiempos son inválidos o no existen, la letra en texto sigue disponible. No incluyas enlaces ni atribuyas tiempos que no tengas.

### Datos de cada edición

El [registro de Mornye](https://raw.githubusercontent.com/mornyeapp/Mornye-Extension/main/registry.json) sirvió de guía para elegir campos; Nexa no descarga ni ejecuta sus extensiones y no consulta ese registro desde WhatsApp. Con [iTunes Search/Lookup](https://performance-partners.apple.com/search-api), `!ficha` incluye fecha, pista y disco de la edición cuando los datos coinciden. Los campos ambiguos se omiten. «444 (Remix)» usa el ID oficial de Apple en vez de depender de una búsqueda por nombre. El registro no es una fuente de letras para el bot.
