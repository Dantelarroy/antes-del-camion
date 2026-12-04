// Textos de la UI en castellano y catalán. Clave → texto; {n} se reemplaza con vars.
export type Lang = "es" | "ca";

export const STRINGS = {
  es: {
    "app.tagline": "El calendario vivo de los trastos de Barcelona",
    "lang.switch": "Canviar a català",

    "onb.title": "¿Dónde está tu portal?",
    "onb.subtitle": "En Barcelona el día de los trastos depende del número de portal, no del barrio.",
    "onb.street": "Calle",
    "onb.number": "N.º",
    "onb.loading": "Cargando calles…",
    "onb.submit": "Ver mi día",
    "onb.locate": "📍 Usar mi ubicación",
    "onb.locating": "Buscando tu portal…",
    "onb.result": "Tu portal saca trastos los",
    "onb.window": "De 20 a 22 h, un solo día por semana.",
    "onb.demanda": "Tu portal es «a demanda»",
    "onb.verify": "Verificalo en el buscador del Ajuntament",
    "onb.confirm": "Ver qué hay cerca",
    "onb.notmine": "No es mi portal",

    "sheet.count": "{n} muebles antes del camión",
    "sheet.count1": "1 mueble antes del camión",
    "sheet.sidewalk": "{n} en la acera",
    "sheet.want": "Lo quiero",
    "sheet.reserved": "Ya está reservado",
    "sheet.pickup": "Recogida: {day} 20-22 h",

    "tonight.button": "🌙 Esta noche",
    "tonight.title": "🌙 Esta noche · 20-22 h",
    "tonight.empty": "Nada en la acera todavía. Volvé a mirar a las 20 h.",
    "tonight.summary": "{n} en la acera · {km} · {min} min a pie",
    "tonight.exit": "Salir",
    "tonight.banner": "Esta noche se enciende tu zona:",
    "tonight.bannerCount": "{n} en la acera a menos de 1 km.",
    "tonight.route": "Ver ruta",

    "portal.chip": "Tu portal: {day}",
    "mock": "datos de prueba",

    "nr.title": "Esto no va a la calle",
    "nr.lead": "Llevalo a un punto verde: allí lo reciclan bien y es gratis.",
    "nr.nearest": "Punto verde más cercano",
    "nr.away": "a {km}",
    "nr.directions": "Cómo llegar",
    "nr.finder": "Buscar puntos verdes en el mapa de Barcelona",
    "nr.paid": "¿Es mucho volumen? Servicio de recogida a domicilio de pago (en menos de 36 h)",

    "qr.title": "Decidme dónde vivís y os digo vuestro día",
    "qr.subtitle": "Escaneá con la cámara del móvil · sin registro",
    "map.legend": "Días aproximados por proximidad. Confirmá en el link oficial.",
    "loading": "Cargando el calendario…",
  },
  ca: {
    "app.tagline": "El calendari viu dels trastos de Barcelona",
    "lang.switch": "Cambiar a castellano",

    "onb.title": "On és el teu portal?",
    "onb.subtitle": "A Barcelona el dia dels trastos depèn del número de portal, no del barri.",
    "onb.street": "Carrer",
    "onb.number": "Núm.",
    "onb.loading": "Carregant carrers…",
    "onb.submit": "Veure el meu dia",
    "onb.locate": "📍 Fer servir la meva ubicació",
    "onb.locating": "Buscant el teu portal…",
    "onb.result": "El teu portal treu trastos els",
    "onb.window": "De 20 a 22 h, un sol dia a la setmana.",
    "onb.demanda": "El teu portal és «a demanda»",
    "onb.verify": "Comprova-ho al cercador de l'Ajuntament",
    "onb.confirm": "Veure què hi ha a prop",
    "onb.notmine": "No és el meu portal",

    "sheet.count": "{n} mobles abans del camió",
    "sheet.count1": "1 moble abans del camió",
    "sheet.sidewalk": "{n} a la vorera",
    "sheet.want": "El vull",
    "sheet.reserved": "Ja està reservat",
    "sheet.pickup": "Recollida: {day} 20-22 h",

    "tonight.button": "🌙 Aquesta nit",
    "tonight.title": "🌙 Aquesta nit · 20-22 h",
    "tonight.empty": "Encara no hi ha res a la vorera. Torna a mirar a les 20 h.",
    "tonight.summary": "{n} a la vorera · {km} · {min} min a peu",
    "tonight.exit": "Sortir",
    "tonight.banner": "Aquesta nit s'encén la teva zona:",
    "tonight.bannerCount": "{n} a la vorera a menys d'1 km.",
    "tonight.route": "Veure la ruta",

    "portal.chip": "El teu portal: {day}",
    "mock": "dades de prova",

    "nr.title": "Això no va al carrer",
    "nr.lead": "Porta-ho a un punt verd: allà el reciclen bé i és gratuït.",
    "nr.nearest": "Punt verd més proper",
    "nr.away": "a {km}",
    "nr.directions": "Com arribar-hi",
    "nr.finder": "Buscar punts verds al plànol de Barcelona",
    "nr.paid": "És molt volum? Servei de recollida a domicili de pagament (en menys de 36 h)",

    "qr.title": "Digueu-me on viviu i us dic el vostre dia",
    "qr.subtitle": "Escaneja amb la càmera del mòbil · sense registre",
    "map.legend": "Dies aproximats per proximitat. Confirma-ho a l'enllaç oficial.",
    "loading": "Carregant el calendari…",
  },
} as const;

export type StringKey = keyof (typeof STRINGS)["es"];

export const DAY_NAMES: Record<Lang, Record<string, string>> = {
  es: { lunes: "Lunes", martes: "Martes", miercoles: "Miércoles", jueves: "Jueves", viernes: "Viernes", a_demanda: "A demanda" },
  ca: { lunes: "Dilluns", martes: "Dimarts", miercoles: "Dimecres", jueves: "Dijous", viernes: "Divendres", a_demanda: "A demanda" },
};
