/**
 * Crea el Google Form y la Hoja del directorio «Negocios de vecinos · Edificio Morar».
 *
 * Cómo usarlo (5 minutos, gratis, con tu cuenta de Google):
 *  1. Entra a https://script.google.com → «Nuevo proyecto».
 *  2. Borra lo que haya, pega TODO este archivo y guarda.
 *  3. Elige la función «crearFormularioMorar» y pulsa «Ejecutar». Acepta los permisos (son de tu propia cuenta).
 *  4. Abre «Registro de ejecución»: ahí salen el link del formulario, el de la hoja y el bloque para config.js.
 *
 * Qué crea:
 *  - Un Google Form con 6 preguntas: Nombre del negocio, Vecino, Rubro, Servicios principales, Dpto, Redes sociales.
 *  - Una Hoja con las respuestas + una columna «Aprobado» (escribe «sí» para publicar)
 *    + una pestaña «Publicados» que muestra SOLO lo aprobado y SOLO las columnas públicas.
 *
 * Lo único manual después: Archivo → Compartir → Publicar en la web → pestaña «Publicados» → CSV,
 * y pegar ese link en sheetCsvUrl de config.js.
 */
function crearFormularioMorar() {
  var TITULOS = [
    { clave: 'negocio',   titulo: 'Nombre del negocio',     parrafo: false, obligatoria: true },
    { clave: 'vecino',    titulo: 'Vecino',                 parrafo: false, obligatoria: true },
    { clave: 'rubro',     titulo: 'Rubro',                  parrafo: false, obligatoria: true },
    { clave: 'servicios', titulo: 'Servicios principales',  parrafo: true,  obligatoria: true },
    { clave: 'dpto',      titulo: 'Dpto',                   parrafo: false, obligatoria: true },
    { clave: 'redes',     titulo: 'Redes sociales',         parrafo: true,  obligatoria: false }
  ];

  var form = FormApp.create('Registro de negocios · Edificio Morar');
  form.setDescription('Gratis para vecinos. Lo que registres se publica en el resumen de negocios del edificio ' +
    'después de revisarlo. Puedes pedir que lo corrijan o lo quiten cuando quieras.');
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setConfirmationMessage('¡Gracias! Tu negocio aparecerá en el resumen cuando se revise.');

  var campos = {};
  TITULOS.forEach(function (t) {
    var item = t.parrafo ? form.addParagraphTextItem() : form.addTextItem();
    item.setTitle(t.titulo).setRequired(t.obligatoria);
    // Se saca el código entry.N de cada pregunta con un enlace prellenado.
    var url = form.createResponse().withItemResponse(item.createResponse('x')).toPrefilledUrl();
    campos[t.clave] = url.match(/entry\.\d+/)[0];
  });

  var ss = SpreadsheetApp.create('Negocios Edificio Morar (respuestas)');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  SpreadsheetApp.flush();

  var respuestas = ss.getSheets().filter(function (s) { return s.getFormUrl(); })[0];
  // Columna A = Marca temporal, B..G = las 6 preguntas, H = Aprobado.
  respuestas.getRange('H1').setValue('Aprobado (escribe «sí» para publicar)');
  var nombre = "'" + respuestas.getName().replace(/'/g, "''") + "'";

  var pub = ss.insertSheet('Publicados');
  pub.getRange('A1:F1').setValues([TITULOS.map(function (t) { return t.titulo; })]);
  pub.getRange('A2').setFormula('=IFERROR(FILTER(' + nombre + '!B2:G, REGEXMATCH(LOWER(' + nombre + '!H2:H), "^s[ií]")), "")');
  // Borra la hoja vacía que crea Google por defecto, si sobra.
  ss.getSheets().forEach(function (s) {
    if (s.getSheetId() !== respuestas.getSheetId() && s.getName() !== 'Publicados' && s.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(s);
  });

  var config = {
    action: form.getPublishedUrl().replace(/\/viewform.*$/, '/formResponse'),
    campos: campos
  };
  Logger.log('Formulario (para compartir): ' + form.shortenFormUrl(form.getPublishedUrl()));
  Logger.log('Hoja de respuestas: ' + ss.getUrl());
  Logger.log('Pega esto en config.js, en googleForm:\n' + JSON.stringify(config, null, 2));
}
