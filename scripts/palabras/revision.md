# Revisión a mano de las palabras

Criterios que se han seguido al pasar de `candidatos.json` a `impostor/js/words.js`:

1. **Fuera las palabras con varios sentidos** que WordNet mete en la categoría por un sentido raro: «padre», «hombre», «mundo» (animales), «forma», «especial» (comida), «bajo», «servicio» (objetos de casa), «era», «caja» (lugares).
2. **Fuera lo poco conocido o regional** («simón», «abra», «vera») y lo que puede incomodar en una fiesta familiar.
3. **Pistas nuevas cuando la de WordNet era demasiado general** (casi todas: «animal», «alimento», «edificio», «contenedor»). La categoría ya la ve todo el mundo, así que la pista tiene que ayudar un poco más sin delatar: Playa → «Vacaciones» (no «Arena»), Perro → «Ladrido», Hospital → «Urgencias».
4. **Se añadieron palabras muy conocidas** que no salían por la frecuencia o por la jerarquía (Paella, Churros, Pádel, Patinete…), sobre todo para llegar a unas 110 por categoría.
5. **Ninguna palabra se repite entre categorías** (ni con tildes distintas: Plato y Plató), para que «no repetir en la partida» sea fácil.
6. Películas y series y Personajes famosos: títulos y personas muy conocidos en España, de varias épocas, más algunos personajes de ficción.
