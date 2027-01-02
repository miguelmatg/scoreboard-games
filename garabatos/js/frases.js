/*
 * Qué hay que dibujar en Garabatos. Global: Frases. Lista propia, para toda la familia:
 *   facil    una palabra, que se dibuja en unos segundos (para los peques)
 *   normal   una escena corta
 *   loca     algo que no ha visto nadie
 * PALABRAS son las del Teléfono por equipos: sueltas, sin sinónimos entre ellas, para responder
 * eligiendo de la lista (`buscar`) y que no haya dudas de si se ha acertado.
 */
const Frases = (() => {
  const l = s => s.split('|').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const LISTAS = {
    facil: l(`Un gato|Un perro|Un pez|Una casa|El sol|La luna|Una flor|Un árbol|Un coche|Un barco|Un avión|Una pelota|Una manzana|Un plátano|Una pizza|Un helado|
      Una tarta de cumpleaños|Un globo|Un paraguas|Unas gafas|Un sombrero|Una bota|Un reloj|Una llave|Una cama|Una silla|Un libro|Un lápiz|Una bicicleta|Un tren|
      Un cohete|Un robot|Un fantasma|Un castillo|Una corona|Una estrella|El arcoíris|Una nube con lluvia|Un muñeco de nieve|Una mariposa|Una araña|Un caracol|
      Un pulpo|Una tortuga|Una serpiente|Un pato|Un conejo|Un elefante|Una jirafa|Un león|Un cerdo|Una vaca|Un pingüino|Un dinosaurio|Un dragón|Una ballena|
      Un cocodrilo|Una sirena|Un pirata|Un payaso|Una guitarra|Un tambor|Una tele|Un teléfono|Una zanahoria|Una fresa|Un huevo frito|Una hamburguesa|Un regalo|Un cactus`),
    normal: l(`Un gato en la luna|Un perro paseando a su dueño|Un pingüino en la playa|Un elefante en bicicleta|Una vaca saltando una valla|Un oso comiendo miel|
      Un pirata buscando un tesoro|Una bruja volando en su escoba|Un ratón robando queso|Un mono comiendo plátanos|Un pez fuera del agua|Una rana con corona|
      Un cocinero con la comida quemada|Un partido de fútbol bajo la lluvia|Una excursión a la montaña|Un castillo de arena|Un atasco en la autopista|
      Un dentista con un cocodrilo|Un camarero al que se le cae la bandeja|Una abuela haciendo croquetas|Un niño soplando las velas|Un picnic lleno de hormigas|
      Un bombero bajando a un gato de un árbol|Un astronauta plantando una bandera|Una familia en una tienda de campaña|Una noche de tormenta|Un búho leyendo un libro|
      Una jirafa con bufanda|Un león en la peluquería|Un tiburón persiguiendo una barca|Un caracol ganando una carrera|Una oveja negra entre ovejas blancas|
      Un fantasma asustado|Un vampiro en el dentista|Un robot regando las plantas|Un mago sacando un conejo de la chistera|Un payaso en monopatín|
      Un surfista en una ola gigante|Un esquiador contra un árbol|Un pescador que pesca una bota|Una ardilla con demasiadas nueces|Un perro escondiendo un hueso|
      Un bebé conduciendo un coche|Los Reyes Magos en camello|Papá Noel atascado en la chimenea|Un muñeco de nieve en verano|Un mercadillo lleno de gente|
      Una pelea de almohadas|Un koala durmiendo la siesta|Una tortuga con prisa|Un cumpleaños en la piscina|Un dragón apagando una vela|Una princesa jugando al fútbol|
      Un pulpo tocando el piano|Una araña tejiendo un jersey|Un caballero con miedo a un ratón|Un tren cruzando un puente|Una casa en un árbol|Un volcán en erupción|
      Un submarino entre peces|Un domingo de paella|Un gallo despertando al pueblo|Un gato mirando una pecera|Un viaje en globo|Una cola para ir al baño|
      Un profesor dormido en clase|Una boda en la playa|Un camello en un semáforo`),
    loca: l(`Una sandía conduciendo un autobús|Un dinosaurio en clase de yoga|Una croqueta con superpoderes|Un semáforo enamorado|Una vaca astronauta con gafas de sol|
      Un pulpo jugando al tenis contra sí mismo|Un cactus que quiere abrazos|Un pollo asado huyendo del horno|Una lavadora que come calcetines|Un tiburón vegetariano|
      Un unicornio poniendo gasolina|La luna comiéndose una pizza|Un tomate en una fiesta de lechugas|Un plátano en el psicólogo|Un ejército de patatas fritas|
      Un caracol con cohetes|Una nube que llueve helado|Un esqueleto en el gimnasio|Un huevo frito tomando el sol|Una abuela luchando contra un robot|
      Un pingüino vendiendo helados en el desierto|Una jirafa en un submarino|Un vampiro alérgico al tomate|Un váter volador|Una ballena en la bañera|
      Un zombi haciendo la compra|Un gato presidente dando un discurso|Una zanahoria persiguiendo a un conejo|Un elefante escondido detrás de una flor|
      Un cocodrilo con brackets|Una hormiga levantando un coche|Un brócoli rompiendo corazones|Un extraterrestre bailando sevillanas|Un sofá que se escapa de casa|
      Un pez con paraguas|Un oso polar en una sauna|Una paella gigante con piscina|Un pirata con miedo al agua|Una momia sin papel higiénico|Un calcetín buscando a su pareja|
      Un perro que pasea a un dinosaurio|Una bruja con la escoba averiada|Un muñeco de nieve comiendo sopa caliente|Una gallina que pone balones|Un ninja en patinete|
      Un ratón domando leones|Un aguacate levantando pesas|Un fantasma que se ha dejado la sábana en la lavadora|Un tenedor enamorado de una sopa|Una oveja contando personas para dormir|
      Un despertador con sueño|Un queso con alas|Una silla cansada de que se sienten|Un dragón con hipo|Un cerdo en un concurso de belleza|Una tostada que cae de pie|
      Una rana directora de orquesta|Un espagueti haciendo de cuerda floja|Un mamut en un ascensor|Una estatua con cosquillas`),
  };
  const PALABRAS = l(`Abeja|Abrigo|Ajedrez|Ajo|Ambulancia|Ancla|Anillo|Antena|Araña|Arco|Ardilla|Armario|Arpa|Ascensor|Aspiradora|Astronauta|Autobús|Avestruz|Avión|Bailarina|
    Balanza|Ballena|Bañera|Barba|Barco|Batería|Bicicleta|Bigote|Bocadillo|Bombero|Bombilla|Bota|Botella|Bruja|Búho|Bufanda|Buzón|Caballo|Cactus|Calabaza|Calavera|
    Calcetín|Cama|Camello|Campana|Canguro|Cangrejo|Caracol|Castillo|Cebolla|Cebra|Cementerio|Cepillo de dientes|Cerdo|Cereza|Champiñón|Chimenea|Churro|Cocinero|Cocodrilo|
    Cohete|Columpio|Cometa|Conejo|Corazón|Corona|Cuchara|Dado|Delfín|Dentista|Diana|Dinosaurio|Dragón|Ducha|Elefante|Erizo|Escalera|Escoba|Espada|Espejo|Estrella|Faro|
    Fantasma|Flamenco|Flor|Foca|Fresa|Fuente|Gafas|Gallina|Gamba|Gato|Globo|Gorila|Grúa|Guante|Guitarra|Hacha|Hamburguesa|Helado|Helicóptero|Hormiga|Huevo frito|Iglú|Imán|
    Isla|Jamón|Jirafa|Lámpara|Lápiz|Lavadora|León|Libro|Limón|Llave|Lluvia|Lobo|Luna|Lupa|Maleta|Mano|Manzana|Mapa|Mariposa|Mariquita|Martillo|Medalla|Medusa|Microondas|
    Molino|Momia|Monopatín|Montaña|Montaña rusa|Mosca|Muñeco de nieve|Murciélago|Nido|Nube|Ojo|Oso|Oveja|Paella|Palmera|Palomitas|Paracaídas|Paraguas|Pastel|Pato|Payaso|
    Peine|Pera|Perro|Pez|Piano|Pingüino|Piña|Piñata|Pirámide|Pirata|Piruleta|Piscina|Pizza|Plátano|Portería|Pozo|Puente|Pulpo|Queso|Rana|Ratón|Reloj|Rey|Robot|Rueda|Sandía|
    Semáforo|Serpiente|Serrucho|Silla|Sirena|Sofá|Sol|Sombrero|Submarino|Tambor|Taza|Teléfono|Televisión|Tenedor|Tiburón|Tienda de campaña|Tijeras|Toro|Tortuga|
    Tractor|Tren|Trompeta|Tobogán|Unicornio|Uvas|Vaca|Vampiro|Vela|Ventana|Ventilador|Volcán|Zanahoria|Zapato|Zorro`);
  /* Sin mayúsculas, tildes, signos ni el artículo. */
  const pelada = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().replace(/^(un|una|unos|unas|el|la|los|las) +/, '');
  /* Las palabras de la lista que encajan con lo escrito: primero las que empiezan así. */
  function buscar(texto, max = 6) {
    const q = pelada(texto);
    if (!q) return [];
    const p = PALABRAS.map(w => [w, pelada(w)]);
    return p.filter(x => x[1].startsWith(q)).concat(p.filter(x => !x[1].startsWith(q) && x[1].includes(' ' + q))).map(x => x[0]).slice(0, max);
  }
  /* La palabra de la lista que es justo esa, o ''. */
  const exacta = texto => { const q = pelada(texto); return PALABRAS.find(w => pelada(w) === q) || ''; };
  const NOMBRES = { facil: 'Fáciles', normal: 'Normales', loca: 'Locas' };
  /* Una que no haya salido; la apunta en `usadas`. Cuando se acaban, vuelve a empezar. */
  const siguiente = (dificultad, usadas, azar) => sacar(LISTAS[dificultad], usadas, azar);
  function sacar(lista, usadas, azar = Math.random) {
    let libres = lista.filter(f => !usadas.includes(f));
    if (!libres.length) {
      for (let i = usadas.length - 1; i >= 0; i--) if (lista.includes(usadas[i])) usadas.splice(i, 1);
      libres = lista;
    }
    const f = libres[Math.floor(azar() * libres.length)];
    usadas.push(f);
    return f;
  }
  return { LISTAS, PALABRAS, NOMBRES, pelada, buscar, exacta, sacar, siguiente };
})();

if (typeof module !== 'undefined') module.exports = Frases;
