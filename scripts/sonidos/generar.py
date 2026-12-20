"""
Genera los sonidos del Impostor en impostor/sonidos/ (ver README.md de esta carpeta).

  pip install numpy scipy pyloudnorm      # y ffmpeg en el PATH
  python3 -I scripts/sonidos/generar.py [nombre ...]      # sin nombres: todos

Los efectos con grabación real salen de BigSoundBank (CC0) y se descargan a una caché;
el resto se sintetiza con sintes.py. Salida: MP3 mono a 44,1 kHz.
"""
import os
import subprocess
import sys
import tempfile
import urllib.request

import numpy as np
import pyloudnorm
from scipy.io import wavfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sintes import *  # noqa: E402,F401,F403
import musica  # noqa: E402

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SALIDA = os.path.join(RAIZ, 'impostor', 'sonidos')
CACHE = os.environ.get('SONIDOS_CACHE', os.path.join(tempfile.gettempdir(), 'impostor-bsb'))


# ---------- Grabaciones de BigSoundBank ----------

def bsb(num, desde=0.0, hasta=None):
    """Una grabación de bigsoundbank.com (CC0) por su número, recortada en segundos."""
    os.makedirs(CACHE, exist_ok=True)
    mp3 = os.path.join(CACHE, f'{num}.mp3')
    if not os.path.exists(mp3):
        urllib.request.urlretrieve(f'https://bigsoundbank.com/UPLOAD/mp3/{num}.mp3', mp3)
    crudo = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                           capture_output=True, check=True).stdout
    x = np.frombuffer(crudo, np.float32).astype(float)
    return x[int(desde * SR): int(hasta * SR) if hasta else None]


def mezclar(*partes):
    """(inicio en s, señal, ganancia) → una sola señal."""
    n = max(int(a * SR) + len(s) for a, s, _ in partes)
    x = np.zeros(n)
    for a, s, g in partes:
        i = int(a * SR)
        x[i:i + len(s)] += g * s
    return x


def recortar(x, dur, salida=0.03):
    return suave(x[:int(dur * SR)], 0.001, salida)


# ---------- Efectos de la interfaz ----------

def toque():
    # Clic del trackpad de un MacBook Pro (BigSoundBank n.º 1738), solo la pulsación.
    x = bsb('1738', 0.105, 0.205)
    x = filtro(x, 'highpass', 300)
    return recortar(x, 0.1, 0.04), -24


def entra():
    # Tapón de champán (n.º 648) y una nota de marimba que sube: «pop» alegre.
    pop = bsb('0648', 0.24, 0.40)
    m1 = mazo('E6', 0.2, 0.45, 'marimba')
    m2 = mazo('A6', 0.2, 0.5, 'marimba')
    x = mezclar((0, pop, 0.9), (0.03, m1, 0.5), (0.09, m2, 0.55))
    return recortar(x, 0.32, 0.08), -17


def voto():
    # Confirmación discreta: dos notas de marimba muy juntas.
    x = mezclar((0, mazo('G5', 0.2, 0.7, 'marimba'), 1), (0.07, mazo('D6', 0.2, 0.8, 'marimba'), 1))
    return recortar(x, 0.3, 0.08), -18


def turno():
    # Aviso de dos notas, de pregunta (sube una quinta), con vibráfono.
    x = mezclar((0, mazo('D5', 0.18, 0.8), 1), (0.16, mazo('A5', 0.3, 0.9), 1))
    return recortar(reverb(x, 0.12, 0.8), 0.5, 0.12), -16


def todos():
    # Cierre: arpegio mayor de vibráfono y glockenspiel que acaba arriba.
    notas = ['C5', 'E5', 'G5', 'C6']
    partes = [(i * 0.09, mazo(n, 0.5 if i == 3 else 0.15, 0.75 + i * 0.05), 1) for i, n in enumerate(notas)]
    partes.append((0.27, mazo('C7', 0.3, 0.35, 'glock'), 1))
    x = reverb(mezclar(*partes), 0.15, 1.0)
    return recortar(x, 0.8, 0.25), -16


# ---------- Tensión y revelación ----------

def sello():
    # Tampón de goma contra la mesa: golpe seco grabado (puñetazo n.º 2463 de BigSoundBank),
    # con un golpe grave sintético debajo y un toque de madera.
    punch = bsb('2463', 0.09, 0.40)
    n = int(0.45 * SR)
    tt = t(n)
    grave = np.sin(2 * np.pi * np.cumsum(70 + 80 * np.exp(-tt / 0.012)) / SR) * np.exp(-tt / 0.07)
    papel = filtro(ruido(n), 'bandpass', [600, 4000]) * np.exp(-tt / 0.02)
    x = mezclar((0, punch, 1.0), (0.004, grave, 0.9), (0.002, papel, 0.35), (0.01, madera(0.5, 900), 0.4))
    return recortar(x, 0.5, 0.15), -14


# ---------- Cortinillas ----------

def acierta():
    # Giro de guion: glissando de vibráfono hacia arriba y el «ba-dum-tss» de batería de los
    # chistes (BigSoundBank n.º 2409).
    notas = ['D5', 'E5', 'F#5', 'G5', 'A5', 'B5', 'C#6', 'D6', 'E6', 'F#6', 'A6']
    partes = [(i * 0.035, mazo(n, 0.12 if i < len(notas) - 1 else 0.6, 0.5 + i * 0.03), 1) for i, n in enumerate(notas)]
    redoble = bsb('2409', 0.02, 1.9)
    x = mezclar(*partes, (0.55, redoble, 1.0))
    return recortar(reverb(x, 0.1, 1.0), 2.45, 0.4), -15


EFECTOS = {f.__name__: f for f in (toque, entra, voto, turno, todos, sello, acierta)}
# Cada efecto devuelve (señal, sonoridad objetivo en LUFS).
MUSICA = musica.PIEZAS  # cortinillas y bucles: nombre → (señal, LUFS, es_bucle)


# ---------- Salida ----------

def exportar(nombre, x, kbps=128):
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, 'x.wav')
        wavfile.write(wav, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
        destino = os.path.join(SALIDA, nombre + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k',
                        '-ac', '1', destino], check=True)
    print(f'{nombre}.mp3  {len(x) / SR:.2f} s  pico {20 * np.log10(np.max(np.abs(x)) + 1e-9):.1f} dB')


def a_lufs(x, objetivo):
    """Lleva la señal a una sonoridad (LUFS) con un limitador para no pasar de -1 dBFS de pico."""
    medidor = pyloudnorm.Meter(SR, block_size=min(0.4, len(x) / SR * 0.9))
    techo = 10 ** (-1 / 20)
    for _ in range(4):
        x = x * 10 ** ((objetivo - medidor.integrated_loudness(x)) / 20)
        if np.max(np.abs(x)) > techo:
            x = comprimir(x, techo * 0.7, 6)
            x = x * min(1, techo / np.max(np.abs(x)))
    return x


def main(nombres):
    for nombre in nombres or [*EFECTOS, *MUSICA]:
        if nombre in EFECTOS:
            x, lufs = EFECTOS[nombre]()
            exportar(nombre, a_lufs(x, lufs))
        else:
            x, lufs, bucle = MUSICA[nombre]()
            exportar(nombre, a_lufs(x, lufs), 96 if bucle else 128)


if __name__ == '__main__':
    main(sys.argv[1:])
