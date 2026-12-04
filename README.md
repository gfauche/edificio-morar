# Negocios de vecinos · Edificio Morar (GitHub Pages)

Sitio estático gratuito de 2 páginas, sin servidor ni dependencias externas:
- **`registro.html` (formulario):** Nombre del negocio · Vecino · Rubro (checklist, uno o varios) · Servicios principales · Dpto · Redes sociales (hasta 5 links) · autorización.
- **`index.html` (resumen para todos):** totales (negocios, rubros, dptos), **filtro por rubro** con conteo (cada rubro tiene su propio link para compartir, p. ej. `?rubro=Eventos`), buscador, una ficha por negocio con botones a sus redes, y botón **Imprimir o guardar PDF**.
- Arriba de ambas páginas: nombre del edificio, dirección y menú.

Todo se configura en **`config.js`**. Ese archivo es público: no pongas contraseñas ni llaves.

## 1. Publicarlo en GitHub Pages (gratis)
1. Crea un repositorio **nuevo y público** (por ejemplo `edificio-morar`). No publiques el repo `coach`: es privado y tiene material personal.
2. Copia **solo el contenido de esta carpeta** a la raíz del repo nuevo y haz commit.
3. *Settings → Pages → Deploy from a branch → `main` / `(root)` → Save*.
4. En 1–2 minutos queda en `https://TU-USUARIO.github.io/edificio-morar/`. Comparte ese link en el grupo del edificio.

## 2. Dónde llegan los registros: Supabase

Desde dic. 2026 el directorio guarda todo en **Supabase** (proyecto `xutpmanfpvqubsjkjkul`). El backend anterior (`morar.php` en GoDaddy) ya no se usa: en `config.js` queda `apiUrl: ""`.

**Qué hace falta para que funcione:**
1. **Base de datos:** correr `supabase/morar.sql` en Supabase > SQL Editor. Es idempotente y crea la tabla `morar_negocios`, la seguridad (RLS) y las funciones `morar_registrar`, `morar_actualizar`, `morar_retirar` y `morar_generar_codigo`.
2. **config.js:** `supabaseUrl` y `supabaseKey` (la clave **publicable**, nunca la `service_role`).
3. **Proyecto activo:** en el plan gratis Supabase pausa el proyecto tras días sin uso. Si el directorio deja de cargar, entra al panel de Supabase y pulsa *Restore*.

**Cómo funciona:**
- **Registrar** (`registro.html`): llama a `morar_registrar`. Valida campos, acepta hasta 5 redes (solo enlaces http/https), limita a 30 altas por hora y descarta bots con un campo oculto `web`. Al final muestra al vecino un **código de edición de 10 caracteres** que no se vuelve a mostrar. En la base solo se guarda su hash.
- **Editar o retirar** (`editar.html`, botón en cada ficha): pide ese código. Retirar oculta la ficha, no la borra.
- **Leer** (`index.html`, `perfil.html`): lectura pública solo de fichas activas. El hash del código no es legible desde la web.
- **Seguimiento:** los enlaces a EnAlgodón y Finanzas Decodificadas llevan `utm_source=edificio_morar`, `utm_medium=directorio` y `utm_campaign=morar`.

**Tareas de administrador** (al final de `supabase/morar.sql` están las consultas listas): ver todas las fichas, ocultar spam, reactivar una ficha y dar un código nuevo a un vecino que perdió el suyo.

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
