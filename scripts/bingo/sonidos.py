"""
Genera los efectos y la música del bingo en bingo/sonidos/ (ver el README de esa carpeta).
Todo se sintetiza aquí con scripts/sonidos/sintes.py (el mismo sintetizador del Impostor): sin
muestras de nadie, así que no hay licencias de terceros.

  pip install numpy scipy pyloudnorm      # y ffmpeg en el PATH
  python3 -I scripts/bingo/sonidos.py [nombre ...]      # sin nombres: todos
"""
import os
import sys

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(AQUI, '..', 'sonidos'))
from sintes import (SR, Pista, acorde, bombo, caja, charles, comprimir, contrabajo, escobilla, fagot, filtro,  # noqa: E402
                    golpe_escobilla, madera, mazo, pizzicato, platillo, reverb, ruido, suave, t, trompeta)
import generar  # noqa: E402  (exportar y a_lufs)

generar.SALIDA = os.path.abspath(os.path.join(AQUI, '..', '..', 'bingo', 'sonidos'))
RNG = np.random.default_rng(22)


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


def clac(vel=0.6, f=2600):
    """Choque de dos bolas de plástico: un clic seco y agudo."""
    n = int(0.05 * SR)
    tt = t(n)
    x = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 0.004) + 0.6 * filtro(ruido(n), 'bandpass', [f * 0.7, min(f * 2.5, 16000)]) * np.exp(-tt / 0.006)
    return vel * x


# ---------- Efectos ----------

def toque():
    return recortar(madera(0.6, 1900), 0.08, 0.03), -24


def marca():
    # Ficha que se pone en la casilla: «toc» de madera con una nota de marimba.
    x = mezclar((0, madera(0.5, 1300), 1), (0.005, mazo('A6', 0.15, 0.5, 'marimba'), 0.6))
    return recortar(x, 0.22, 0.08), -20


def entra():
    # Alguien se une: dos notas de marimba que suben y un glockenspiel.
    x = mezclar((0, mazo('C6', 0.2, 0.6, 'marimba'), 1), (0.08, mazo('G6', 0.2, 0.7, 'marimba'), 1), (0.16, mazo('C7', 0.3, 0.3, 'glock'), 1))
    return recortar(reverb(x, 0.1, 0.8), 0.6, 0.15), -18


def manivela():
    # Girar la manivela de la máquina: carraca de madera y las bolas chocando dentro.
    partes = []
    for k in range(14):  # carraca: clics que se aceleran un poco
        partes.append((k * 0.085 - k * k * 0.0009, madera(0.55, 1100 + (k % 2) * 250), 1))
    for _ in range(46):  # bolas revueltas
        partes.append((RNG.uniform(0.02, 1.15), clac(RNG.uniform(0.15, 0.45), RNG.uniform(1800, 3600)), 1))
    n = int(1.3 * SR)
    rumor = filtro(ruido(n), 'bandpass', [900, 3000]) * (0.05 + 0.04 * np.sin(np.linspace(0, 3 * np.pi, n)) ** 2)
    partes.append((0, rumor, 1))
    return recortar(mezclar(*partes), 1.3, 0.2), -20


def bola():
    # Sale la bola: cae por la boquilla, bota y suena un «ding».
    n = int(0.14 * SR)
    tt = t(n)
    golpe = np.sin(2 * np.pi * np.cumsum(180 + 260 * np.exp(-tt / 0.01)) / SR) * np.exp(-tt / 0.04)
    partes = [(0, golpe, 0.8)]
    for k, (a, v) in enumerate(((0.0, 0.7), (0.16, 0.45), (0.27, 0.3), (0.34, 0.18), (0.385, 0.1))):
        partes.append((a, clac(v, 2200 - k * 120), 1))
    partes.append((0.42, mazo('E6', 0.5, 0.7), 1))
    partes.append((0.42, mazo('B6', 0.4, 0.3, 'glock'), 1))
    return recortar(reverb(mezclar(*partes), 0.12, 0.9), 1.2, 0.3), -16


def canto():
    # ¡Alguien canta! Tres avisos rápidos de vibráfono y un redoble corto de caja.
    partes = [(i * 0.13, mazo(nota, 0.12, 0.8), 1) for i, nota in enumerate(['A5', 'A5', 'A5'])]
    for k in range(10):
        partes.append((0.42 + k * 0.045, caja(0.2 + k * 0.04, 0.9), 0.5))
    partes.append((0.88, mazo('E6', 0.4, 0.9), 1))
    return recortar(reverb(mezclar(*partes), 0.12, 0.9), 1.3, 0.3), -16


def linea():
    # Línea correcta: fanfarria corta de trompetas con caja y platillo.
    p = Pista(140, 2, cola=2.0)
    for b, notas, d in ((0, ['C5', 'E5'], .3), (0.5, ['C5', 'E5'], .3), (1, ['E5', 'G5'], .3), (1.5, ['G5', 'C6'], 1.2)):
        p.poner(b, acorde(trompeta, notas, d, 0.9), 1.0)
        p.poner(b, caja(0.7), 0.5)
    p.poner(1.5, platillo(0.7), 0.6)
    p.poner(1.5, bombo(0.9), 0.9)
    p.poner(1.5, contrabajo('C2', 0.9, 1.0), 1.0)
    p.poner(1.5, mazo('C7', 0.6, 0.4, 'glock'), 0.7)
    return suave(reverb(p.corte(1.2), 0.18, 1.2)[: int(2.3 * SR)], 0.002, 0.4), -15


def bingo():
    # ¡Bingo! Fanfarria más larga, con redoble, platillos y glockenspiel arriba.
    p = Pista(150, 4, cola=2.5)
    for k in range(16):
        p.poner(k / 8, caja(0.15 + k * 0.03, 0.9), 0.5)
    frase = [(2, ['G4', 'C5', 'E5'], .25), (2.33, ['G4', 'C5', 'E5'], .25), (2.66, ['G4', 'C5', 'E5'], .25),
             (3, ['C5', 'E5', 'G5'], .5), (4, ['A4', 'D5', 'F5'], .4), (4.5, ['B4', 'D5', 'G5'], .4),
             (5, ['C5', 'E5', 'G5', 'C6'], 1.6)]
    for b, notas, d in frase:
        p.poner(b, acorde(trompeta, notas, d * p.negra() * 2, 0.95), 1.0)
    for b, nota in ((2, 'C2'), (3, 'C2'), (4, 'F2'), (4.5, 'G2'), (5, 'C2')):
        p.poner(b, contrabajo(nota, 0.4 if b < 5 else 1.4, 1.0), 1.1)
        p.poner(b, bombo(0.9), 0.9)
    p.poner(5, platillo(1.0), 0.8)
    for i, nota in enumerate(['C6', 'E6', 'G6', 'C7', 'E7']):
        p.poner(5 + i * 0.25, mazo(nota, 0.4, 0.5, 'glock'), 0.6)
    return suave(reverb(p.corte(2.0), 0.2, 1.4)[: int(4.2 * SR)], 0.002, 0.6), -14


def novale():
    # No vale: fagot que baja a saltitos, «buah, buah, buaaah».
    p = Pista(130, 2, cola=1.5)
    for b, nota, d in ((0, 'Eb3', .35), (0.5, 'D3', .35), (1, 'Db3', .35), (1.5, 'C3', 1.1)):
        p.poner(b, fagot(nota, d, 0.9), 1.0)
        p.poner(b, pizzicato(nota.replace('3', '2'), 0.3, 0.7), 0.6)
    return suave(reverb(p.corte(0.9), 0.12, 1.0)[: int(1.9 * SR)], 0.002, 0.4), -16


# ---------- Música (bucles) ----------
# Progresión alegre de verbena en do mayor: I vi IV V. Vibráfono y marimba, contrabajo y escobillas.
ACORDES = [('C', ['C4', 'E4', 'G4'], 'C2'), ('Am', ['A3', 'C4', 'E4'], 'A1'), ('F', ['F3', 'A3', 'C4'], 'F1'), ('G', ['G3', 'B3', 'D4'], 'G1')]
MELODIA = {
    'C': ['E5', 'G5', 'C6', 'G5'], 'Am': ['E5', 'A5', 'C6', 'A5'], 'F': ['F5', 'A5', 'C6', 'A5'], 'G': ['D5', 'G5', 'B5', 'D6'],
}


def bucle(bpm, compases, melodia=True, densidad=1.0, lufs=-20):
    p = Pista(bpm, compases, swing=0.35)
    for c in range(compases):
        nombre, acorde_n, bajo = ACORDES[c % 4]
        b0 = c * 4
        # Contrabajo: tónica y quinta.
        quinta = {'C2': 'G1', 'A1': 'E2', 'F1': 'C2', 'G1': 'D2'}[bajo]
        for k, nota in enumerate([bajo, quinta, bajo, quinta]):
            p.poner(b0 + k, contrabajo(nota, 0.45, 0.8), 0.9)
        # Acordes de marimba a contratiempo.
        for k in range(4):
            p.poner(b0 + k + 0.5, acorde(lambda n, *a: mazo(n, 0.15, 0.45, 'marimba'), acorde_n), 0.45 * densidad)
        # Escobillas y charles.
        for k in range(4):
            p.poner(b0 + k, escobilla(0.35, 0.16), 0.5)
            if k % 2:
                p.poner(b0 + k, golpe_escobilla(0.45), 0.5)
            p.poner(b0 + k + 0.5, charles(0.18), 0.4 * densidad)
        # Melodía de vibráfono, solo en los compases pares para que respire.
        if melodia and c % 2 == 0:
            for k, nota in enumerate(MELODIA[nombre]):
                p.poner(b0 + k, mazo(nota, 0.35, 0.55), 0.55)
        elif melodia:
            p.poner(b0, mazo(MELODIA[nombre][2], 1.2, 0.45), 0.45)
    x = reverb(p.bucle(), 0.12, 1.0, bucle=True)
    return comprimir(x, 0.45, 2.5), lufs, True


def musica_sala():
    return bucle(104, 16, melodia=True, lufs=-19)


def musica_juego():
    # Debajo de la voz: más tranquila y sin melodía casi.
    return bucle(96, 16, melodia=False, densidad=0.7, lufs=-23)


def musica_fin():
    return bucle(126, 16, melodia=True, densidad=1.1, lufs=-18)


EFECTOS = {f.__name__: f for f in (toque, marca, entra, manivela, bola, canto, linea, bingo, novale)}
MUSICA = {'musica-sala': musica_sala, 'musica-juego': musica_juego, 'musica-fin': musica_fin}


def main(nombres):
    for nombre in nombres or [*EFECTOS, *MUSICA]:
        if nombre in EFECTOS:
            x, lufs = EFECTOS[nombre]()
            generar.exportar(nombre, generar.a_lufs(x, lufs))
        else:
            x, lufs, _ = MUSICA[nombre]()
            generar.exportar(nombre, generar.a_lufs(x, lufs), 96)


if __name__ == '__main__':
    main(sys.argv[1:])
