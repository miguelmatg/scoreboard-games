/*
 * Palabras y pistas del Impostor. Global: ImpostorPalabras.
 *
 * Origen: los sustantivos comunes salen de WordNet en español (Multilingual Central Repository 3.0,
 * CC BY 3.0, ver README.md) filtrados por frecuencia de uso con scripts/palabras/candidatos.py.
 * Después se revisaron a mano: fuera las palabras raras o con varios sentidos y se cambiaron las
 * pistas por otras que ayudan sin delatar (Playa → «Vacaciones», no «Arena»). Películas y series y
 * Personajes famosos son una selección a mano de títulos y nombres muy conocidos en España.
 *
 * Cada entrada es «Palabra|Pista». La pista nunca contiene la palabra ni al revés (lo prueban los tests).
 */
const ImpostorPalabras = (() => {
  const C = {
    comida: ['Comida', `
Paella|Domingo · Tortilla|Huevos · Pizza|Horno · Hamburguesa|Parrilla · Croqueta|Bechamel · Gazpacho|Verano
Pan|Barra · Queso|Vaca · Jamón|Embutido · Chorizo|Pimentón · Salchicha|Barbacoa · Pollo|Asado
Manzana|Árbol · Naranja|Zumo · Plátano|Canarias · Fresa|Nata · Uva|Nochevieja · Sandía|Pepitas
Melón|Verano · Limón|Ácido · Pera|Árbol · Piña|Tropical · Cereza|Rojo · Melocotón|Almíbar
Kiwi|Verde · Mango|Tropical · Dátil|Palmera · Aguacate|Guacamole · Tomate|Ensalada · Lechuga|Ensalada
Cebolla|Llorar · Ajo|Vampiro · Patata|Freír · Zanahoria|Conejo · Pimiento|Relleno · Pepino|Ensalada
Berenjena|Morado · Calabaza|Halloween · Champiñón|Bosque · Garbanzo|Cocido · Lenteja|Cuchara · Arroz|Grano
Espagueti|Italia · Macarrones|Gratinado · Lasaña|Capas · Sopa|Cuchara · Cocido|Invierno · Fabada|Asturias
Churros|Chocolate · Chocolate|Cacao · Helado|Cucurucho · Tarta|Cumpleaños · Galleta|Merienda · Magdalena|Desayuno
Flan|Caramelo · Natillas|Postre · Turrón|Navidad · Roscón|Reyes · Donut|Agujero · Bizcocho|Horno
Yogur|Nevera · Mantequilla|Tostada · Miel|Abeja · Mermelada|Tostada · Aceite|Oliva · Vinagre|Aliño
Sal|Mar · Azúcar|Dulce · Ketchup|Patatas · Mayonesa|Salsa · Mostaza|Perrito · Palomitas|Cine
Bocadillo|Recreo · Sándwich|Pan de molde · Tostada|Desayuno · Cereales|Desayuno · Huevo|Gallina · Gamba|Marisco
Mejillón|Marisco · Calamar|Rebozado · Boquerones|Vinagre · Sardina|Lata · Atún|Lata · Salmón|Rosa
Merluza|Pescadería · Bacalao|Cuaresma · Filete|Carnicería · Chuleta|Brasa · Albóndiga|Salsa · Empanada|Masa
Café|Taza · Té|Infusión · Leche|Vaca · Zumo|Desayuno · Agua|Grifo · Refresco|Burbujas
Limonada|Verano · Batido|Vaso · Horchata|Valencia · Sidra|Asturias · Cerveza|Caña · Vino|Bodega
Cava|Brindis · Sangría|Jarra · Caramelo|Dulce · Chicle|Globo · Piruleta|Palo · Gominola|Bolsa
Almendra|Fruto seco · Nuez|Cáscara · Cacahuete|Mono · Pipas|Parque · Aceituna|Aperitivo · Pistacho|Verde
Sushi|Japón · Taco|México · Burrito|México · Kebab|Noche · Nachos|Queso fundido · Gofre|Cuadritos`],
    animales: ['Animales', `
Perro|Ladrido · Gato|Bigotes · Caballo|Establo · Vaca|Leche · Cerdo|Granja · Oveja|Lana
Cabra|Monte · Gallina|Huevos · Gallo|Amanecer · Pato|Estanque · Conejo|Madriguera · Ratón|Queso
Rata|Alcantarilla · Hámster|Jaula · León|Sabana · Tigre|Rayas · Leopardo|Manchas · Elefante|Trompa
Jirafa|Cuello · Cebra|Rayas · Hipopótamo|Río · Rinoceronte|Cuerno · Gorila|Selva · Mono|Plátano
Oso|Miel · Panda|China · Koala|Australia · Canguro|Bolsa · Lobo|Luna · Zorro|Astuto
Ciervo|Bosque · Jabalí|Monte · Ardilla|Bellota · Erizo|Pinchos · Murciélago|Cueva · Topo|Túnel
Camello|Desierto · Burro|Carga · Toro|Plaza · Delfín|Saltos · Ballena|Océano · Tiburón|Aleta
Pulpo|Tentáculos · Medusa|Picadura · Estrella de mar|Playa · Cangrejo|Pinzas · Langosta|Pinzas · Foca|Hielo
Pingüino|Polo · Morsa|Colmillos · Nutria|Río · Castor|Presa · Tortuga|Caparazón · Serpiente|Veneno
Cocodrilo|Pantano · Lagarto|Sol · Camaleón|Colores · Rana|Charca · Sapo|Charca · Caracol|Concha
Babosa|Lluvia · Gusano|Tierra · Abeja|Miel · Avispa|Picadura · Mosca|Verano · Mosquito|Picor
Hormiga|Fila · Araña|Ocho patas · Mariposa|Alas · Escarabajo|Coraza · Mariquita|Puntos · Saltamontes|Hierba
Grillo|Noche · Libélula|Estanque · Águila|Montaña · Halcón|Vista · Búho|Noche · Loro|Hablar
Paloma|Plaza · Gorrión|Ciudad · Cuervo|Negro · Cigüeña|Campanario · Flamenco|Rosa · Avestruz|Correr
Pavo real|Plumas · Pavo|Acción de Gracias · Cisne|Lago · Gaviota|Puerto · Buitre|Carroña · Pez payaso|Anémona
Anguila|Escurridiza · Trucha|Río · Caballito de mar|Océano · Mapache|Basura · Mofeta|Olor · Perezoso|Lento
Llama|Andes · Alpaca|Lana · Yak|Montaña · Bisonte|Pradera · Reno|Navidad · Alce|Cornamenta
Hiena|Risa · Guepardo|Velocidad · Lince|Doñana · Comadreja|Granja · Hurón|Mascota · Chinchilla|Suave
Dinosaurio|Fósil · Dragón de Komodo|Isla · Iguana|Terrario · Tucán|Pico · Colibrí|Flor · Ornitorrinco|Pico`],
    lugares: ['Lugares', `
Playa|Vacaciones · Montaña|Excursión · Hospital|Urgencias · Colegio|Recreo · Aeropuerto|Maleta · Estación|Andén
Cine|Butaca · Teatro|Telón · Museo|Cuadros · Biblioteca|Silencio · Supermercado|Carro · Mercado|Puesto
Restaurante|Mesa · Bar|Caña · Cafetería|Desayuno · Hotel|Recepción · Camping|Tienda · Piscina|Bañador
Parque|Columpios · Zoo|Jaulas · Circo|Carpa · Estadio|Afición · Gimnasio|Pesas · Iglesia|Campanas
Catedral|Gótico · Castillo|Torre · Palacio|Rey · Cárcel|Barrotes · Comisaría|Denuncia · Juzgado|Toga
Ayuntamiento|Alcalde · Banco|Dinero · Farmacia|Receta · Peluquería|Tijeras · Panadería|Madrugar · Carnicería|Mostrador
Librería|Estantes · Oficina|Ordenador · Fábrica|Máquinas · Granja|Animales · Puerto|Barcos · Faro|Luz
Isla|Náufrago · Desierto|Arena · Selva|Lianas · Bosque|Árboles · Río|Corriente · Lago|Barca
Cascada|Agua · Cueva|Oscuridad · Volcán|Lava · Glaciar|Hielo · Valle|Prado · Pueblo|Fiestas
Ciudad|Tráfico · Plaza|Fuente · Calle|Acera · Autopista|Peaje · Puente|Río · Túnel|Oscuridad
Cementerio|Lápidas · Discoteca|Música · Casino|Ruleta · Feria|Atracciones · Parque de atracciones|Montaña rusa · Acuario|Peces
Planetario|Estrellas · Observatorio|Telescopio · Laboratorio|Probetas · Universidad|Examen · Guardería|Bebés · Residencia|Abuelos
Cocina|Fogones · Baño|Ducha · Dormitorio|Cama · Salón|Sofá · Jardín|Flores · Garaje|Coche
Terraza|Sol · Ático|Vistas · Sótano|Escaleras · Balcón|Macetas · Portal|Buzones · Escalera|Peldaños
Gasolinera|Surtidor · Taller|Mecánico · Lavandería|Lavadoras · Tienda de ropa|Probador · Centro comercial|Tiendas · Rastro|Domingo
Embajada|Pasaporte · Hospital veterinario|Mascotas · Spa|Relax · Sauna|Calor · Pista de hielo|Patines · Bolera|Bolos
Mina|Carbón · Pozo|Cubo · Granero|Paja · Establo|Caballos · Huerto|Hortalizas · Viñedo|Vendimia
Oasis|Palmeras · Pirámide|Egipto · Muralla|Defensa · Monasterio|Monjes · Convento|Monjas · Acantilado|Costa
Estudio de televisión|Cámaras · Estación espacial|Órbita · Luna|Astronauta · Polo Norte|Frío · Rascacielos|Altura · Mar|Olas`],
    profesiones: ['Profesiones', `
Médico|Bata · Enfermero|Hospital · Dentista|Muelas · Veterinario|Mascotas · Farmacéutico|Receta · Psicólogo|Diván
Profesor|Pizarra · Maestro|Recreo · Abogado|Juicio · Juez|Martillo · Policía|Placa · Bombero|Manguera
Soldado|Uniforme · Piloto|Cabina · Azafato|Avión · Capitán|Barco · Marinero|Puerto · Pescador|Caña
Agricultor|Campo · Ganadero|Vacas · Jardinero|Plantas · Florista|Ramo · Panadero|Horno · Pastelero|Tartas
Cocinero|Fogones · Camarero|Bandeja · Carnicero|Cuchillo · Frutero|Mercado · Pescadero|Hielo · Charcutero|Embutido
Peluquero|Tijeras · Barbero|Navaja · Esteticista|Uñas · Sastre|Aguja · Costurera|Hilo · Zapatero|Suela
Carpintero|Madera · Fontanero|Tuberías · Electricista|Cables · Albañil|Ladrillos · Pintor|Brocha · Mecánico|Taller
Cerrajero|Llaves · Arquitecto|Planos · Ingeniero|Cálculos · Informático|Ordenador · Programador|Código · Científico|Laboratorio
Astronauta|Espacio · Astrónomo|Telescopio · Químico|Probeta · Biólogo|Células · Arqueólogo|Excavación · Historiador|Pasado
Periodista|Noticias · Fotógrafo|Cámara · Reportero|Micrófono · Presentador|Televisión · Locutor|Radio · Escritor|Novela
Poeta|Versos · Actor|Escenario · Cantante|Micrófono · Músico|Instrumento · Bailarín|Escenario · Director de orquesta|Batuta
Artista|Lienzo · Escultor|Mármol · Diseñador|Moda · Modelo|Pasarela · Payaso|Nariz roja · Mago|Chistera
Futbolista|Balón · Entrenador|Banquillo · Árbitro|Silbato · Socorrista|Playa · Taxista|Taxímetro · Camionero|Carretera
Conductor de autobús|Parada · Cartero|Cartas · Repartidor|Paquetes · Mensajero|Moto · Basurero|Contenedor · Barrendero|Escoba
Cajero|Caja · Dependiente|Tienda · Vendedor|Cliente · Banquero|Dinero · Contable|Números · Secretario|Agenda
Recepcionista|Mostrador · Guía turístico|Grupo · Detective|Lupa · Espía|Secretos · Guardia de seguridad|Vigilancia · Portero|Edificio
Alcalde|Ayuntamiento · Político|Elecciones · Diplomático|Embajada · Notario|Firma · Traductor|Idiomas · Bibliotecario|Libros
Minero|Casco · Leñador|Hacha · Pastor|Rebaño · Apicultor|Colmena · Herrero|Yunque · Joyero|Anillos
Cura|Misa · Monja|Convento · Torero|Capote · Domador|Circo · Youtuber|Vídeos · Influencer|Seguidores`],
    casa: ['Objetos de casa', `
Cama|Dormir · Almohada|Sueño · Manta|Frío · Sábana|Cama · Sofá|Siesta · Sillón|Salón
Silla|Sentarse · Mesa|Comida · Armario|Ropa · Estantería|Libros · Lámpara|Luz · Espejo|Reflejo
Reloj|Hora · Despertador|Mañana · Televisión|Mando · Mando a distancia|Sofá · Radio|Música · Ordenador|Teclado
Teléfono|Llamada · Cargador|Enchufe · Enchufe|Corriente · Bombilla|Idea · Vela|Cumpleaños · Linterna|Apagón
Nevera|Frío · Congelador|Hielo · Horno|Asado · Microondas|Calentar · Lavadora|Ropa · Lavavajillas|Platos
Tostadora|Desayuno · Cafetera|Mañana · Batidora|Cocina · Exprimidor|Naranja · Sartén|Aceite · Olla|Puchero
Cazo|Leche · Plato|Comida · Vaso|Agua · Taza|Café · Tenedor|Pinchar · Cuchillo|Cortar
Cuchara|Sopa · Cucharón|Cazuela · Servilleta|Mesa · Mantel|Comida · Bandeja|Desayuno · Jarra|Agua
Botella|Tapón · Abrelatas|Conserva · Sacacorchos|Vino · Rallador|Queso · Colador|Pasta · Tabla de cortar|Cocina
Escoba|Polvo · Fregona|Suelo · Aspiradora|Alfombra · Plumero|Polvo · Cubo|Agua · Recogedor|Escoba
Bayeta|Limpiar · Esponja|Jabón · Jabón|Manos · Champú|Pelo · Cepillo de dientes|Pasta · Toalla|Ducha
Peine|Pelo · Secador|Pelo · Plancha|Arrugas · Tendedero|Pinzas · Percha|Armario · Pinza|Ropa
Alfombra|Suelo · Cortina|Ventana · Persiana|Sol · Cojín|Sofá · Cuadro|Pared · Florero|Flores
Maceta|Planta · Papelera|Basura · Cubo de basura|Bolsa · Llave|Puerta · Timbre|Visita · Buzón|Cartas
Calefacción|Invierno · Ventilador|Calor · Aire acondicionado|Verano · Estufa|Frío · Chimenea|Fuego · Termo|Agua caliente
Tijeras|Cortar · Celo|Pegar · Pegamento|Pegar · Martillo|Clavo · Destornillador|Tornillo · Escalera de mano|Altura
Bolígrafo|Escribir · Lápiz|Goma · Cuaderno|Notas · Agenda|Fechas · Calendario|Días · Libro|Leer
Juego de mesa|Dados · Puzle|Piezas · Baraja|Cartas · Peluche|Abrazo · Muñeca|Niños · Pelota|Jugar
Guitarra|Cuerdas · Piano|Teclas · Caja de herramientas|Bricolaje · Botiquín|Tiritas · Paraguas|Lluvia · Zapatillas de casa|Pies`],
    deportes: ['Deportes', `
Fútbol|Gol · Baloncesto|Canasta · Tenis|Raqueta · Pádel|Pala · Balonmano|Portería · Voleibol|Red
Natación|Piscina · Ciclismo|Bicicleta · Atletismo|Pista · Maratón|Kilómetros · Boxeo|Guantes · Judo|Kimono
Kárate|Cinturón · Taekwondo|Patada · Esgrima|Espada · Lucha libre|Máscara · Golf|Hoyo · Rugby|Melé
Béisbol|Bate · Hockey|Stick · Hockey sobre hielo|Disco · Patinaje|Patines · Esquí|Nieve · Snowboard|Tabla
Surf|Olas · Navegación a vela|Viento · Remo|Barca · Piragüismo|Río · Buceo|Oxígeno · Waterpolo|Gorro
Gimnasia|Colchoneta · Gimnasia rítmica|Cinta · Halterofilia|Pesas · Escalada|Pared · Alpinismo|Cumbre · Senderismo|Mochila
Equitación|Caballo · Hípica|Obstáculos · Fórmula 1|Circuito · Motociclismo|Curvas · Rally|Barro · Karting|Circuito
Tiro con arco|Diana · Dardos|Diana · Billar|Taco · Bolos|Pista · Petanca|Bolas · Ajedrez|Jaque
Ping-pong|Mesa · Bádminton|Pluma · Squash|Pared · Triatlón|Tres pruebas · Pentatlón|Cinco pruebas · Salto de longitud|Arena
Salto de altura|Listón · Salto con pértiga|Garrocha · Lanzamiento de jabalina|Lanzar · Lanzamiento de disco|Lanzar · Carrera de relevos|Testigo · Vallas|Saltar
Parkour|Ciudad · Skate|Rampa · BMX|Trucos · Paracaidismo|Avión · Parapente|Montaña · Puenting|Cuerda
Pesca|Caña · Caza|Escopeta · Yoga|Esterilla · Pilates|Core · Crossfit|Box · Aeróbic|Música
Zumba|Baile · Baile deportivo|Pareja · Sumo|Japón · Kickboxing|Patada · Capoeira|Brasil · Kung fu|China
Frontón|Pared · Pelota vasca|Mano · Curling|Escoba · Bobsleigh|Trineo · Biatlón|Esquí · Lacrosse|Red
Fútbol sala|Pabellón · Fútbol americano|Casco · Críquet|Inglaterra · Polo|Caballos · Ultimate|Disco · Fútbol playa|Arena
Tiro al plato|Escopeta · Natación sincronizada|Piscina · Saltos de trampolín|Piscina · Kitesurf|Cometa · Windsurf|Viento · Motocross|Barro
Aquagym|Piscina · Spinning|Gimnasio · Running|Zapatillas · Marcha atlética|Caminar · Ciclocross|Barro · Duatlón|Correr
Gimnasia artística|Anillas · Trampolín|Saltar · Tiro olímpico|Diana · Paddle surf|Tabla · Rafting|Rápidos · Barranquismo|Cañón`],
    transporte: ['Transporte', `
Coche|Volante · Moto|Casco · Bicicleta|Pedales · Patinete|Acera · Autobús|Parada · Tren|Vías
Metro|Subterráneo · Tranvía|Cables · Taxi|Bandera · Avión|Aeropuerto · Helicóptero|Hélices · Barco|Puerto
Velero|Viento · Yate|Lujo · Ferry|Coches · Crucero|Vacaciones · Submarino|Profundidad · Lancha|Motor
Canoa|Remo · Kayak|Pala · Barca|Lago · Balsa|Río · Globo aerostático|Cesta · Dirigible|Zepelín
Cohete|Espacio · Nave espacial|Galaxia · Camión|Mercancías · Furgoneta|Reparto · Tractor|Campo · Ambulancia|Sirena
Coche de bomberos|Escalera · Coche de policía|Sirena · Grúa|Remolcar · Excavadora|Obras · Autocaravana|Viaje · Caravana|Remolque
Limusina|Fiesta · Descapotable|Verano · Monopatín|Trucos · Patines|Ruedas · Segway|Equilibrio · Quad|Barro
Carruaje|Caballos · Carro|Mulas · Trineo|Nieve · Teleférico|Montaña · Telesilla|Esquí · Funicular|Cuesta
Ascensor|Botones · Escalera mecánica|Centro comercial · Cinta transportadora|Aeropuerto · Tren de alta velocidad|Madrid-Sevilla · Tren de mercancías|Carga · Locomotora|Vapor
Autobús escolar|Niños · Autobús de dos pisos|Turistas · Minibús|Excursión · Taxi acuático|Venecia · Góndola|Venecia · Hidroavión|Agua
Avioneta|Hélice · Bicitaxi|Pedales · Ala delta|Planear · Jet privado|Millonario · Planeador|Silencio · Moto de agua|Olas
Vespa|Italia · Scooter|Ciudad · Bicicleta eléctrica|Batería · Coche eléctrico|Batería · Coche de carreras|Circuito · Kart|Circuito
Rickshaw|Asia · Tren cremallera|Montaña · Diligencia|Oeste · Carreta|Bueyes · Motocarro|Tres ruedas · Carrito de golf|Hoyos
Carrito de la compra|Supermercado · Carretilla|Obras · Silla de ruedas|Rampa · Cochecito de bebé|Paseo · Hoverboard|Equilibrio · Trineo de perros|Nieve
Portaaviones|Marina · Buque de carga|Contenedores · Petrolero|Petróleo · Remolcador|Puerto · Rompehielos|Ártico · Catamarán|Dos cascos
Barco pirata|Bandera · Galeón|Tesoro · Balsa salvavidas|Naufragio · Tanque|Guerra · Jeep|Safari · Todoterreno|Monte
Hormigonera|Obras · Camión de la basura|Contenedor · Barredora|Calle · Quitanieves|Invierno · Coche fúnebre|Cementerio · Tren de juguete|Navidad
Platillo volante|Extraterrestre · Alfombra mágica|Lámpara · Escoba voladora|Bruja · Tren fantasma|Feria · Autobús turístico|Ciudad · Noria|Feria`],
    peliculas: ['Películas y series', `
Titanic|Iceberg · Star Wars|Galaxia · Harry Potter|Magia · El señor de los anillos|Hobbits · Jurassic Park|Dinosaurios · El rey león|Sabana
Toy Story|Juguetes · Frozen|Hielo · Shrek|Ogro · Buscando a Nemo|Océano · Los Simpson|Amarillo · Friends|Café
Juego de tronos|Dragones · La casa de papel|Atraco · Stranger Things|Años 80 · Breaking Bad|Química · Aquí no hay quien viva|Vecinos · La que se avecina|Comunidad
Cuéntame cómo pasó|Familia · Médico de familia|Consulta · Los Serrano|Familia · Verano azul|Playa · El juego del calamar|Corea · Narcos|Colombia
Avatar|Azul · Matrix|Pastilla · Terminator|Robot · Regreso al futuro|DeLorean · Indiana Jones|Látigo · Piratas del Caribe|Barco
Spider-Man|Telaraña · Batman|Murciélago · Superman|Capa · Los Vengadores|Héroes · Iron Man|Armadura · Wonder Woman|Amazona
Jumanji|Tablero · E.T.|Bicicleta · Los Goonies|Tesoro · Cazafantasmas|Ectoplasma · Gremlins|Medianoche · El mago de Oz|Camino amarillo
Mary Poppins|Paraguas · Pinocho|Nariz · Blancanieves|Manzana · La Cenicienta|Zapato · La bella y la bestia|Rosa · Aladdín|Lámpara
La sirenita|Mar · Mulan|China · Coco|México · Up|Globos · Monstruos S.A.|Puertas · Los Increíbles|Familia
Cars|Carreras · Ratatouille|Cocina · Wall-E|Robot · Del revés|Emociones · Gru, mi villano favorito|Minions · Kung Fu Panda|Dragón Guerrero
Madagascar|Zoo · Ice Age|Hielo · Mamma Mia|Abba · Grease|Años 50 · Dirty Dancing|Baile · La La Land|Musical
Pretty Woman|Compras · Forrest Gump|Correr · El padrino|Mafia · Rocky|Boxeo · Gladiator|Roma · Braveheart|Escocia
El exorcista|Miedo · It|Payaso · El resplandor|Hotel · Psicosis|Ducha · Alien|Espacio · Torrente|Policía
Ocho apellidos vascos|Euskadi · Campeones|Baloncesto · El laberinto del fauno|Posguerra · Mar adentro|Cama · Los otros|Casa · Ocho apellidos catalanes|Boda
Élite|Instituto · Las chicas del cable|Teléfono · Física o química|Instituto · Paquita Salas|Representante · El Ministerio del Tiempo|Puertas · Merlí|Filosofía
Los Picapiedra|Dinosaurios · Bob Esponja|Piña · Pokémon|Captura · Doraemon|Bolsillo · Dragon Ball|Bolas · Heidi|Montañas
Los Pitufos|Azules · Barrio Sésamo|Muñecos · Peppa Pig|Charcos · Pocoyó|Niño · Mr. Bean|Osito · Sherlock|Detective
The Office|Oficina · Anatomía de Grey|Hospital · House|Bastón · Perdidos|Isla · Prison Break|Cárcel · The Walking Dead|Zombis
Wednesday|Colegio · The Crown|Reina · Los Bridgerton|Bailes · Barbie|Rosa · Oppenheimer|Bomba · Top Gun|Aviones`],
    famosos: ['Personajes famosos', `
Rafa Nadal|Tenis · Fernando Alonso|Fórmula 1 · Pau Gasol|Baloncesto · Iker Casillas|Portería · Andrés Iniesta|Gol en Sudáfrica · Carolina Marín|Bádminton
Messi|Argentina · Cristiano Ronaldo|Portugal · Michael Jordan|Toro · Usain Bolt|Rayo · Serena Williams|Raqueta · Marc Márquez|Moto
Shakira|Caderas · Rosalía|Motomami · Alejandro Sanz|Corazón partío · Julio Iglesias|Romántico · Enrique Iglesias|Bailando · Raphael|Escándalo
Lola Flores|Faraona · Camarón|Flamenco · Michael Jackson|Paso lunar · Madonna|Reina del pop · Elvis Presley|Tupé · Freddie Mercury|Queen
The Beatles|Liverpool · Taylor Swift|Giras · Beyoncé|Diva · Lady Gaga|Disfraces · Bad Bunny|Reguetón · Ed Sheeran|Guitarra
Antonio Banderas|Málaga · Penélope Cruz|Oscar · Javier Bardem|Oscar · Pedro Almodóvar|Cine · Leonardo DiCaprio|Titanic · Brad Pitt|Hollywood
Tom Cruise|Misión · Angelina Jolie|Labios · Marilyn Monroe|Rubia · Charles Chaplin|Bigote · Audrey Hepburn|Desayuno · Arnold Schwarzenegger|Músculos
Albert Einstein|Relatividad · Isaac Newton|Manzana · Marie Curie|Radiactividad · Leonardo da Vinci|Gioconda · Pablo Picasso|Cubismo · Salvador Dalí|Bigote
Vincent van Gogh|Oreja · Frida Kahlo|Cejas · Miguel de Cervantes|Quijote · William Shakespeare|Teatro · Federico García Lorca|Poeta · Gabriel García Márquez|Macondo
Cristóbal Colón|América · Napoleón|Francia · Cleopatra|Egipto · Julio César|Roma · Juana de Arco|Hoguera · Abraham Lincoln|Sombrero
Mahatma Gandhi|India · Nelson Mandela|Sudáfrica · Martin Luther King|Sueño · Barack Obama|Casa Blanca · Isabel II|Corona · El papa|Vaticano
Steve Jobs|Manzana · Bill Gates|Ordenadores · Elon Musk|Cohetes · Mark Zuckerberg|Red social · Walt Disney|Ratón · Amancio Ortega|Tiendas
Karlos Arguiñano|Cocina · Ferran Adrià|Restaurante · Jordi Hurtado|Saber y ganar · Pablo Motos|Hormigas · Ana Obregón|Televisión · Belén Esteban|Princesa del pueblo
Chiquito de la Calzada|Fistro · Lola Índigo|Baile · Aitana|Triunfo · David Bisbal|Rizos · Isabel Pantoja|Copla · Rocío Jurado|La más grande
Mickey Mouse|Ratón · Mario Bros|Fontanero · Sonic|Erizo · Pikachu|Eléctrico · Popeye|Espinacas · Homer Simpson|Rosquillas
Shin Chan|Travieso · Goku|Pelo · Peter Pan|Nunca Jamás · Pippi Calzaslargas|Trenzas · Darth Vader|Respiración · Yoda|Verde
Sherlock Holmes|Lupa · Drácula|Colmillos · Frankenstein|Tornillos · Don Quijote|Molinos · Caperucita Roja|Lobo · Papá Noel|Trineo
Mortadelo|Disfraces · Asterix|Galos · Tintín|Tupé · Mafalda|Sopa · Garfield|Lasaña · Snoopy|Caseta`],
  };

  const categorias = {};
  for (const [id, [nombre, txt]] of Object.entries(C)) {
    categorias[id] = {
      nombre,
      palabras: txt.split(/·|\n/).map(s => s.trim()).filter(Boolean).map(s => { const [palabra, pista] = s.split('|').map(x => x.trim()); return { palabra, pista }; }),
    };
  }
  return { categorias };
})();

if (typeof module !== 'undefined') module.exports = ImpostorPalabras;
