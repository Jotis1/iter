// Every text of the interface, in Spanish of Spain (LOC-003). The tone is the suite's: close, dry humour, one joke per
// screen at most and none where something goes wrong for real (Regula, foundation «Contenido y tono»).

/** The Spanish catalogue: the shape every other language would copy. */
export const es = {
	app: {
		name: "Iter",
		skipLink: "Ir al contenido",
		home: "Ir a la portada de Iter",
		nav: "Principal",
	},
	landing: {
		metaTitle: "Iter: estudia haciendo, no releyendo",
		metaDescription:
			"Lecciones cortas con texto y actividades para aprender un curso interactuando con él. Gratis, de la suite jotis.me.",
		title: "Estudia haciendo, no releyendo.",
		body: "Iter convierte el temario en lecciones cortas: un poco de texto, una actividad, y otra vez. Lo que fallas vuelve más tarde, justo cuando ya casi se te había olvidado.",
		free: "Gratis. Solo hace falta una cuenta de Google.",
	},
	signIn: {
		metaTitle: "Entrar en Iter",
		title: "Entra en Iter",
		body: "Con tu cuenta de Google. No hay contraseña que recordar, que bastante tienes con el temario.",
		button: "Entrar con Google",
		cancelledTitle: "No has entrado",
		cancelledBody: "Se canceló el inicio de sesión en Google. Cuando quieras, vuelve a intentarlo.",
		closedTitle: "Iter aún no está abierto",
		closedBody: "De momento solo pueden entrar algunas cuentas, y esta no está entre ellas.",
		tooManyTitle: "Demasiados intentos",
		tooManyBody: "Espera un minuto antes de volver a intentarlo.",
		failedTitle: "No se ha podido entrar",
		failedBody: "Algo ha fallado al hablar con Google. Vuelve a intentarlo en un momento.",
	},
	home: {
		metaTitle: "Inicio",
		title: "Hola, {name}",
		description: "Aquí verás tus cursos y lo que te toca repasar.",
		coursesTitle: "Tus cursos",
		emptyTitle: "Aún no hay cursos",
		emptyBody: "Se están preparando. Mientras tanto, nadie te puede pedir que estudies.",
		account: "Cuenta",
		signOut: "Cerrar sesión",
		signOutFailed: "No se ha podido cerrar la sesión. Vuelve a intentarlo.",
	},
	test: {
		multiple: "Hay varias correctas: márcalas todas.",
		check: "Comprobar",
		again: "Responder otra vez",
		rightTitle: "¡Correcto!",
		rightBody: "Has marcado justo las correctas.",
		wrongTitle: "No es correcto",
		wrongBody: "Mira cuáles eran las correctas y por qué.",
		correctOption: "Correcta",
		yourAnswer: "Tu respuesta",
		errorTitle: "No se ha guardado la respuesta",
		errorSession: "Tu sesión ha caducado. Vuelve a entrar y responde otra vez.",
		errorGone: "Esta pregunta ya no está disponible. Recarga la página.",
		errorInvalid: "La respuesta no es válida. Revisa lo que has marcado.",
		errorUnknown: "Algo ha fallado al guardarla. Vuelve a intentarlo en un momento.",
	},
	privacy: {
		metaTitle: "Privacidad",
		metaDescription: "Qué datos guarda Iter de tu cuenta, para qué y cómo pedir que se borren.",
		title: "Privacidad",
		intro: "Iter guarda lo justo para saber que eres tú y, más adelante, tu progreso. Nada más.",
		whatTitle: "Qué guardamos",
		whatBody:
			"De tu cuenta de Google: tu nombre, tu correo y tu foto. De tu sesión: cuándo empieza y caduca, la dirección IP y el navegador desde el que entras.",
		whyTitle: "Para qué",
		whyBody:
			"Para abrirte la sesión, saludarte por tu nombre y guardar lo que estudias. No lo vendemos, no lo compartimos y no hay publicidad ni analítica de terceros.",
		deleteTitle: "Cómo borrarlo",
		deleteBody:
			"Escribe a {email} desde el correo de tu cuenta y borramos la cuenta y todo lo que cuelga de ella.",
		contactEmail: "rgpd@jotis.me",
	},
	footer: {
		privacy: "Privacidad",
		suite: "Iter es parte de jotis.me.",
	},
	notFound: {
		metaTitle: "Página no encontrada",
		title: "Aquí no hay nada",
		body: "Esta página no existe, o se ha ido sin avisar.",
		back: "Volver a la portada",
	},
	error: {
		metaTitle: "Algo ha fallado",
		title: "Algo ha fallado",
		body: "No es culpa tuya. Vuelve a intentarlo en un momento.",
		retry: "Reintentar",
		back: "Volver a la portada",
	},
} as const;
