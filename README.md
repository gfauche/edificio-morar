# Negocios de vecinos · Edificio Morar (GitHub Pages)

Directorio de negocios en un sitio de frontend estático. La configuración actual utiliza **Supabase** como backend para altas, lecturas, ediciones y retiros.

- **`registro.html`:** registro voluntario de negocio, vecino, rubro (uno o varios), servicios, dpto, enlaces a redes (hasta cinco) y autorización de publicación.
- **`index.html`:** resumen de negocios activos, totales, filtros, buscador, fichas, enlaces y función de impresión / PDF.
- **`perfil.html`:** ficha individual enlazada a la tarjeta QR.
- **`editar.html`:** edición o retiro de una ficha mediante código de edición.

La configuración del frontend principal está en **`config.js`**. La página de edición también contiene su propia configuración de conexión: deben mantenerse consistentes si cambia el proyecto Supabase. Cualquier dato del frontend es público; nunca guardar allí contraseñas ni la clave `service_role`.

## 1. Publicación

El repositorio ya contiene los archivos del sitio. Para comprobar o configurar GitHub Pages, revisar *Settings → Pages → Deploy from a branch → `main` / `(root)`*. No asumir que guardar un archivo implica que el sitio se ha desplegado o que el backend funciona.

URL esperada de Pages: `https://gfauche.github.io/edificio-morar/`.

## 2. Origen actual: Supabase

Desde diciembre de 2026 el directorio está configurado para Supabase. En `config.js` se encuentran el URL del proyecto y una clave **publicable**; `apiUrl`, `sheetCsvUrl` y las demás opciones alternativas están vacíos. El backend anterior (`morar.php` en GoDaddy) no se selecciona con esta configuración.

**Puesta en marcha o verificación por el administrador:**
1. Comprobar que el proyecto Supabase está activo y que se ha aplicado la versión de `supabase/morar.sql`, que crea la tabla `morar_negocios`, las políticas de seguridad (RLS) y las funciones `morar_registrar`, `morar_actualizar`, `morar_retirar` y `morar_generar_codigo`. No ejecutar cambios de esquema sin revisar el proyecto.
2. Confirmar que la configuración de `config.js` y la de `editar.html` corresponden al mismo proyecto.
3. Si el directorio no muestra fichas, verificar el estado del proyecto y la respuesta de la API en modo de solo lectura. Una lista vacía del frontend no prueba que no existan registros: una respuesta fallida también puede mostrarse vacía.

**Flujo que implementa el código versionado:**
- Registrar: `morar_registrar` exige autorización, valida los campos, admite hasta cinco enlaces http/https, limita nuevas altas a 30 por hora y descarta el campo trampa `web`. Muestra un código de edición de 10 caracteres; en la base solo se guarda su hash.
- Leer: `index.html` y `perfil.html` consultan fichas activas. `app.js` aplica el filtro de edificio y estado activo; las políticas RLS previstas permiten lectura pública de activos pero no del hash.
- Editar o retirar: `editar.html` solicita el código. Retirar oculta la ficha sin borrarla.
- Moderar: al final de `supabase/morar.sql` hay consultas de administración para revisar fichas, ocultar spam, reactivar y dar un nuevo código a quien lo perdió.

El esquema actual crea altas con `activo=true` por defecto. No presupone aprobación manual previa. Si se desea publicar solamente después de moderar, primero hace falta definir y revisar ese flujo.

## 3. Fuentes alternativas

No están activadas con la configuración vigente. En el frontend, Supabase tiene prioridad para las consultas y un error de su API **no** activa automáticamente el respaldo local. Sin Supabase, se puede configurar una API propia; sin ella, se puede leer desde el CSV publicado de Google Sheets o `data/negocios.json`.

Para una alternativa manual, solo agregar los datos de negocios que hayan autorizado expresamente su publicación en `data/negocios.json`. Ese archivo está actualmente vacío (`[]`). No es un registro completo ni permite deducir el número actual de negocios en Supabase.

Si se configura Google Sheets, usar una pestaña **«Publicados»** con filas autorizadas para publicación y publicar únicamente esa pestaña como CSV. No publicar respuestas privadas ni la hoja de autorizaciones.

## 4. Privacidad y seguridad

La autorización debe ser expresa. El nombre y número de departamento pueden identificar a un residente: no copiarlos desde fuentes privadas, no confundir autorización para el grupo con autorización para publicar en la web y limitar su difusión al propósito previsto. Revisa las fichas, atiende solicitudes de corrección y retiro y no guardes datos personales adicionales ni códigos de edición en GitHub.

Las cuatro páginas del sitio llevan `noindex,nofollow` como instrucción de rastreo: **no es un control de acceso**. El sitio y las fichas activas son accesibles a quienes tengan el enlace. Compartir únicamente con el grupo del edificio tampoco sustituye un control de acceso.

## 5. Pendientes al 31/12/2026

- La dirección se deja vacía por decisión de configuración; puede mantenerse así para preservar la privacidad.
- Verificar el backend en producción y definir quién administra y modera las fichas. La configuración existe en el código; su estado operativo no se ha comprobado.
- El archivo local de negocios sigue vacío: no añadir negocios sin una fuente autorizada y sin confirmar su consentimiento de publicación.
- No hay un archivo de mensajes de WhatsApp versionado en este repositorio.
