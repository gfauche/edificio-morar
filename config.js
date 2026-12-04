// Configuración del sitio. Edita SOLO este archivo.
// Este archivo es público: nada de contraseñas ni llaves aquí.
window.MORAR_CONFIG = {
  edificio: "Edificio Morar",
  // [DIRECCIÓN PENDIENTE]: escribe la dirección real o déjalo vacío.
  direccion: "",
  // Opción A (recomendada, gratis): Google Forms. Ver README.md, paso 2.
  googleForm: {
    action: "",   // https://docs.google.com/forms/d/e/XXXX/formResponse
    campos: {     // código de cada pregunta de tu Google Form (entry.123456)
      negocio: "", vecino: "", rubro: "", servicios: "", dpto: "", redes: ""
    }
  },
  // Opción B: Formspree (https://formspree.io). Pega aquí la URL del formulario.
  formspreeUrl: "",
  // Opción C: solo WhatsApp de quien administra (solo números con código de país, ej. 51999999999).
  whatsappAdmin: "",
  // Resumen en vivo: enlace CSV PUBLICADO de la pestaña «Publicados» de la hoja (ver README, paso 3).
  // Si queda vacío, se lee data/negocios.json.
  sheetCsvUrl: ""
};
