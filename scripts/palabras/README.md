# Palabras del Impostor

Herramienta de desarrollo (no se publica) para sacar las palabras y pistas de `impostor/js/words.js`.

## Fuentes

| Fuente | Para qué | Licencia |
| --- | --- | --- |
| WordNet en español del [Multilingual Central Repository 3.0](http://adimen.si.ehu.es/web/MCR/) (UPV/EHU, UPC), en el paquete `omw-1.4` de NLTK | Sustantivos por categoría y su jerarquía (de ahí la pista) | CC BY 3.0 |
| [FrequencyWords](https://github.com/hermitdave/FrequencyWords) (`es_50k.txt`, subtítulos de OpenSubtitles) | Solo como filtro: quedarse con palabras que la gente usa | CC BY-SA 4.0 (no se publica) |

Cita de WordNet: Gonzalez-Agirre, Laparra y Rigau (2012), *Multilingual Central Repository version 3.0: upgrading a very large lexical knowledge base*, GWC 2012.

## Cómo se usa

```sh
pip install nltk
# wordnet.zip y omw-1.4.zip de https://github.com/nltk/nltk_data (packages/corpora), descomprimidos en <datos>/corpora/
NLTK_DATA=<datos> python3 -I candidatos.py <datos>/corpora/omw-1.4/mcr/wn-data-spa.tab es_50k.txt > candidatos.json
```

`categorias.json` dice de qué ramas de WordNet sale cada categoría. El script da, para cada palabra frecuente, la pista que sale de subir en la jerarquía. Esa lista es solo un punto de partida: se revisa a mano (ver `revision.md`) y lo que queda se escribe en `impostor/js/words.js`. Los tests (`tests/impostor-palabras.test.js`) comprueban que no haya repetidas, que la pista no contenga la palabra y que cada categoría tenga al menos 100.

Películas y series y Personajes famosos no están en WordNet: son una lista hecha a mano. Si más adelante se quiere sacar de Wikidata (CC0), hace falta acceso a `query.wikidata.org`.
