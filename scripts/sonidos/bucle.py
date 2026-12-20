"""
Prepara una pista de música (por ejemplo, de Suno) para que suene en bucle en el juego.

  python3 -I scripts/sonidos/bucle.py <pista.wav> <salida.mp3> <LUFS> <bpm>

Busca un tramo que empiece en los 4 primeros segundos y dure un número entero de compases
de 4 tiempos, y cuyo final suene como su principio (compara 2 s de espectro). Así el salto
del bucle cae a tiempo. Deja fuera el final o el fundido de la canción y elige el tramo más
largo entre los casi tan parecidos como el mejor (margen TOL, por defecto 0,05). Funde 0,6 s
del final sobre el principio, iguala la sonoridad (sin pasar de -1,5 dBFS de pico) y exporta
MP3 estéreo a 128 kbps y 44,1 kHz.
"""
import os
import subprocess
import sys
import tempfile

import numpy as np
import pyloudnorm
from scipy.io import wavfile

ORIGEN, DESTINO, LUFS, BPM = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
TOL = float(os.environ.get('TOL', '0.05'))
HOP, VENTANA = 1024, 2048

sr, x = wavfile.read(ORIGEN)
x = x.astype(float) / 32768
if x.ndim == 1:
    x = x[:, None]
m = x.mean(1)
nt = (len(m) - VENTANA) // HOP
fps = sr / HOP

# Espectro en 40 bandas logarítmicas por trama.
han = np.hanning(VENTANA)
esp = np.array([np.abs(np.fft.rfft(m[i * HOP:i * HOP + VENTANA] * han)) for i in range(nt)])
bordes = np.unique(np.geomspace(2, VENTANA // 2, 41).astype(int))
bandas = np.log1p(10 * np.stack([esp[:, a:b].sum(1) for a, b in zip(bordes[:-1], bordes[1:])], 1))

# Final útil: antes de que el nivel baje 6 dB de la mediana (el final o el fundido).
rms = np.sqrt([np.mean(m[i * HOP:(i + 1) * HOP] ** 2) for i in range(nt)])
nivel = 20 * np.log10(np.convolve(rms, np.ones(int(fps)) / int(fps), 'same') + 1e-9)
fin = nt - 1
while nivel[fin] < np.median(nivel) - 6:
    fin -= 1
fin -= int(1.5 * fps)

w = int(2 * fps)


def huella(i):
    v = bandas[i:i + w].ravel()
    v = v - v.mean()
    return v / (np.linalg.norm(v) + 1e-9)


compas = 4 * 60 / BPM * fps
candidatos = []
for s in range(int(4 * fps)):
    hs = huella(s)
    n = 8
    while s + n * compas + 3 <= fin - w:
        c = int(s + n * compas)
        candidatos += [(float(hs @ huella(e)), s, e) for e in range(c - 2, c + 3)]
        n += 1
mejor = max(c[0] for c in candidatos)
parecido, s, e = max((c for c in candidatos if c[0] >= mejor - TOL), key=lambda c: (c[2] - c[1], c[0]))
S, E = s * HOP, e * HOP

fundido = int(0.6 * sr)
y = x[S:E].copy()
y[:fundido] = (x[S:S + fundido] * np.sqrt(np.linspace(0, 1, fundido))[:, None]
               + x[E:E + fundido] * np.sqrt(np.linspace(1, 0, fundido))[:, None])
medidor = pyloudnorm.Meter(sr)
y *= min(10 ** ((LUFS - medidor.integrated_loudness(y)) / 20), 10 ** (-1.5 / 20) / np.abs(y).max())

with tempfile.TemporaryDirectory() as d:
    wav = os.path.join(d, 'x.wav')
    wavfile.write(wav, sr, (y * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ar', '44100', '-codec:a', 'libmp3lame',
                    '-b:a', '128k', DESTINO], check=True)
print(f'{os.path.basename(DESTINO)}: de {S / sr:.2f} a {E / sr:.2f} s ({(E - S) / sr:.1f} s de {len(m) / sr:.1f}), '
      f'parecido {parecido:.2f} (el mejor {mejor:.2f}), {medidor.integrated_loudness(y):.1f} LUFS')
