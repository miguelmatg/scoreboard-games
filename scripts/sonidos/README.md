# Sonidos del Impostor

Herramienta de desarrollo (no se publica) que crea los efectos y cortinillas de `impostor/sonidos/` y prepara los bucles de música. Qué es cada uno y de dónde sale está en [el README de esa carpeta](../../impostor/sonidos/README.md).

- `sintes.py`: sintetizador mínimo. Vibráfono, marimba y glockenspiel; contrabajo y pizzicato; trompeta (con y sin sordina), fagot y cuerdas en staccato; bombo, caja, charles, escobillas, ride, platillo, madera y aro. Todo es síntesis aditiva o ruido filtrado, sin muestras.
- `musica.py`: las cortinillas, escritas nota a nota.
- `bucle.py`: convierte una pista de música (las de Suno) en un bucle que enlaza a tiempo. Uso en su cabecera.
- `generar.py`: los efectos de la interfaz, que mezclan síntesis con grabaciones de [BigSoundBank](https://bigsoundbank.com) (CC0), y la exportación a MP3 con la sonoridad igualada (LUFS).

`tictac.mp3` y `redoble.mp3` no salen de aquí: son recortes directos de BigSoundBank.

## Cómo se usa

```sh
pip install numpy scipy pyloudnorm      # y ffmpeg en el PATH
python3 -I scripts/sonidos/generar.py                 # todos
python3 -I scripts/sonidos/generar.py turno inicio   # solo esos
```

Las grabaciones de BigSoundBank se descargan la primera vez a una caché (`$SONIDOS_CACHE`, por defecto en la carpeta temporal). El ruido usa una semilla fija, así que con los mismos argumentos sale siempre lo mismo.
