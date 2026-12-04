// Configuración del sitio. Edita SOLO este archivo.
// Este archivo es público: nada de contraseñas ni llaves aquí.
window.MORAR_CONFIG = {
  edificio: "Edificio Morar",
  // Dirección opcional del edificio (si queda vacía se oculta en la cabecera).
  direccion: "",
  // API dinámica activa (guarda registros y actualiza el directorio y tarjetas QR al instante).
  apiUrl: "https://finanzasdecodificadas.pe/api/morar.php",
  // Opciones alternativas opcionales (si se deja apiUrl vacío):
  googleForm: {
    action: "",
    campos: { negocio: "", vecino: "", rubro: "", servicios: "", dpto: "", redes: "" }
  },
  formspreeUrl: "",
  whatsappAdmin: "",
  sheetCsvUrl: ""
};
