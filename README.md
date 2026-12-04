# Negocios de vecinos · Edificio Morar (GitHub Pages)

Sitio estático gratuito de 2 páginas, sin servidor ni dependencias externas:
- **`registro.html` (formulario):** Nombre del negocio · Vecino · Rubro (checklist, uno o varios) · Servicios principales · Dpto · Redes sociales (hasta 3 links) · autorización.
- **`index.html` (resumen para todos):** totales (negocios, rubros, dptos), **filtro por rubro** con conteo (cada rubro tiene su propio link para compartir, p. ej. `?rubro=Eventos`), buscador, una ficha por negocio con botones a sus redes, y botón **Imprimir o guardar PDF**.
- Arriba de ambas páginas: nombre del edificio, dirección y menú.

Todo se configura en **`config.js`**. Ese archivo es público: no pongas contraseñas ni llaves.

## 1. Publicarlo en GitHub Pages (gratis)
1. Crea un repositorio **nuevo y público** (por ejemplo `edificio-morar`). No publiques el repo `coach`: es privado y tiene material personal.
2. Copia **solo el contenido de esta carpeta** a la raíz del repo nuevo y haz commit.
3. *Settings → Pages → Deploy from a branch → `main` / `(root)` → Save*.
4. En 1–2 minutos queda en `https://TU-USUARIO.github.io/edificio-morar/`. Comparte ese link en el grupo del edificio.

## 2. Dónde llegan los registros (elige UNA opción)
**A0. Automático con un script (lo más rápido, 5 min):** abre https://script.google.com → Nuevo proyecto → pega `herramientas/crear-formulario.gs` → ejecuta `crearFormularioMorar`. Crea el Form, la Hoja con la columna «Aprobado» y la pestaña «Publicados» (solo lo aprobado), y te imprime el bloque listo para pegar en `config.js`. Luego solo publicas la pestaña «Publicados» como CSV (paso 3).

**A. Google Forms a mano (gratis):**
1. Crea un Google Form con 6 preguntas, todas de **respuesta corta o párrafo** (no de casillas): *Nombre del negocio*, *Vecino*, *Rubro*, *Servicios principales*, *Dpto*, *Redes sociales*.
2. Menú ⋮ → *Obtener enlace previamente rellenado*. Escribe una palabra en cada pregunta y copia el enlace: ahí aparece cada código `entry.123456`.
3. En `config.js`: `action` = la dirección del formulario cambiando `/viewform` por `/formResponse`, y cada `entry.…` en su campo de `campos`.
4. Las respuestas llegan a la hoja de respuestas del Form.

**B. Formspree:** crea un formulario en formspree.io y pega su URL en `formspreeUrl`.

**C. Solo WhatsApp:** escribe tu número en `whatsappAdmin`; el formulario abre WhatsApp con el registro redactado.

## 3. Llenar el resumen
**En vivo con Google Sheets (recomendado):**
1. En la hoja de respuestas crea una pestaña **«Publicados»** y copia ahí solo las filas que apruebes (mismas columnas).
2. *Archivo → Compartir → Publicar en la web → pestaña «Publicados» → Valores separados por comas (.csv) → Publicar*.
3. Pega ese enlace en `sheetCsvUrl`. El resumen se actualiza solo (Google puede tardar unos minutos).

Los títulos de las columnas se reconocen solos («Nombre del negocio», «Vecino», «Rubro», «Servicios principales», «Dpto», «Redes sociales»); la columna «Marca temporal» se ignora.

**Manual:** agrega cada negocio aprobado en `data/negocios.json`:
```json
[{"negocio":"Dulces Ana","vecino":"Ana","rubro":"Comida y repostería; Eventos","servicios":"Tortas por encargo","dpto":"502","redes":["https://instagram.com/dulcesana"]}]
```

## 4. Datos personales y seguridad (Ley 29733)
- **Nombre + número de dpto es un dato sensible para la seguridad del edificio:** dice quién vive dónde. Por eso: el formulario pide autorización expresa de cada vecino, las páginas llevan `noindex` (Google no las muestra en búsquedas) y conviene compartir el link solo en el grupo del edificio. Si prefieren más reserva, cambien «Dpto» por «Piso» o «Torre».
- Revisa cada registro antes de publicarlo y borra a quien lo pida.
- Solo se publican enlaces `http(s)`; cualquier otro se descarta.

## 5. Mensajes para el grupo
Textos listos en `MENSAJES_WHATSAPP.md` (lanzamiento, recordatorio, confirmación, retiro y link por rubro).

## 6. Pendientes
- `[DIRECCIÓN PENDIENTE]` en `config.js` (o déjala vacía para más reserva).
- Elegir y configurar el destino de los registros (punto 2).
- Definir quién administra y aprueba los registros.
