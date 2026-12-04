// Configuración del sitio. Edita SOLO este archivo.
// Este archivo es público: nada de contraseñas ni llaves aquí.
window.MORAR_CONFIG = {
  edificio: "Edificio Morar",
  // Dirección opcional del edificio (si queda vacía se oculta en la cabecera).
  direccion: "",
  // API dinámica activa (guarda registros y actualiza el directorio y tarjetas QR al instante).
  apiUrl: "",
// Directorio en Supabase (la clave "publishable" es publica por diseno; la seguridad la dan RLS y el codigo de edicion).
supabaseUrl: "https://xutpmanfpvqubsjkjkul.supabase.co",
supabaseKey: "sb_publishable_v--_aZqLfOUn4-WIbaLiAg_c_fZVg-5",
  // Opciones alternativas opcionales (si se deja apiUrl vacío):
  googleForm: {
    action: "",
    campos: { negocio: "", vecino: "", rubro: "", servicios: "", dpto: "", redes: "" }
  },
  formspreeUrl: "",
  whatsappAdmin: "",
  sheetCsvUrl: ""
};
