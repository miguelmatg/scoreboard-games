"""
Sintetizador mínimo para los efectos y la música del Impostor (numpy + scipy).
Instrumentos por síntesis aditiva (cada nota es una suma de parciales con su propia caída),
percusión con ruido filtrado y un secuenciador sencillo con swing. Todo en mono a 44,1 kHz.
"""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
RNG = np.random.default_rng(7)


def hz(nota):
    """'C4', 'F#3', 'Bb2' o un número MIDI → frecuencia."""
    return 440.0 * 2 ** ((midi(nota) - 69) / 12)


def midi(nota):
    if isinstance(nota, (int, float)):
        return nota
    base = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[nota[0]]
    resto = nota[1:]
    while resto and resto[0] in '#b':
        base += 1 if resto[0] == '#' else -1
        resto = resto[1:]
    return base + 12 * (int(resto) + 1)


def t(n):
    return np.arange(n) / SR


def filtro(x, tipo, f, orden=2):
    sos = butter(orden, f, btype=tipo, fs=SR, output='sos')
    return sosfilt(sos, x)


def ruido(n):
    return RNG.standard_normal(n)


def ataque(n, seg):
    e = np.ones(n)
    k = min(n, max(1, int(seg * SR)))
    e[:k] = np.linspace(0, 1, k)
    return e


def soltar(x, dur, rel):
    """Apaga la nota al cabo de dur segundos con una caída de rel segundos."""
    n0, k = int(dur * SR), max(1, int(rel * SR))
    if n0 >= len(x):
        return x
    x = x.copy()
    x[n0:n0 + k] *= np.linspace(1, 0, len(x[n0:n0 + k]))
    x[n0 + k:] = 0
    return x[:n0 + k]


# ---------- Instrumentos de altura ----------

def aditiva(f, n, parciales, vib=0.0, vib_f=5.5):
    """parciales: lista de (relación, amplitud, caída en s o None para sostener)."""
    tt = t(n)
    # vibrato como modulación de frecuencia: f·(1 + vib·sin(ωt))
    fm = -vib * np.cos(2 * np.pi * vib_f * tt) / (2 * np.pi * vib_f) if vib else 0
    x = np.zeros(n)
    for r, a, tau in parciales:
        fr = f * r
        if fr > SR * 0.45:
            continue
        env = np.exp(-tt / tau) if tau else 1.0
        x += a * env * np.sin(2 * np.pi * fr * (tt + fm))
    return x


def mazo(nota, dur=1.0, vel=0.8, tipo='vibrafono'):
    """Vibráfono, marimba o glockenspiel."""
    f = hz(nota)
    if tipo == 'marimba':
        largo = 0.25 + 60 / f
        p = [(1, 1, largo), (3.93, 0.3, largo * 0.25), (9.2, 0.08, largo * 0.08)]
        n = int(min(largo * 5, 2.5) * SR)
    elif tipo == 'glock':
        p = [(1, 1, 1.2), (2.76, 0.35, 0.4), (5.4, 0.15, 0.15), (8.93, 0.06, 0.08)]
        n = int(2.5 * SR)
    else:
        p = [(1, 1, 1.6), (4.0, 0.22, 0.35), (10.0, 0.06, 0.08)]
        n = int(max(dur, 0.3) * SR + 0.6 * SR)
    x = aditiva(f, n, p)
    if tipo == 'vibrafono':
        x *= 1 + 0.22 * np.sin(2 * np.pi * 5.2 * t(n))
        x = soltar(x, max(dur, 0.25), 0.35)
    golpe = filtro(ruido(400), 'bandpass', [min(f * 2, 8000), min(f * 6, 15000)]) * np.exp(-np.arange(400) / 60)
    x[:400] += 0.15 * golpe
    return vel * x * ataque(len(x), 0.002)


def cuerda(nota, dur=0.5, vel=0.8, brillo=1.0, caida=1.0, pos=0.22, cuerpo=None):
    """Cuerda pulsada (contrabajo, pizzicato): parciales armónicos, los agudos caen antes."""
    f = hz(nota)
    n = int((min(dur, 3 * caida) + 0.12) * SR)
    p = []
    for k in range(1, 40):
        if k * f > 9000 * brillo:
            break
        a = abs(np.sin(np.pi * k * pos)) / k ** (1.3 / brillo)
        if cuerpo:
            a *= cuerpo(k * f)
        p.append((k, a, caida / (1 + 0.6 * (k - 1) ** 1.2)))
    x = aditiva(f, n, p)
    x = soltar(x, dur, 0.08)
    return vel * x * ataque(len(x), 0.003)


def contrabajo(nota, dur=0.6, vel=0.8):
    cuerpo = lambda fr: 1.0 if fr < 400 else (400 / fr) ** 1.5
    x = cuerda(nota, dur, vel, brillo=0.8, caida=0.9, pos=0.18, cuerpo=cuerpo)
    golpe = filtro(ruido(600), 'lowpass', 900) * np.exp(-np.arange(600) / 120)
    x[:600] += 0.08 * vel * golpe
    return x


def pizzicato(nota, dur=0.25, vel=0.8):
    cuerpo = lambda fr: 1.6 if 250 < fr < 1200 else (0.7 if fr < 3500 else 0.3)
    return cuerda(nota, dur, vel, brillo=0.9, caida=0.28, pos=0.15, cuerpo=cuerpo)


def formante(fr, centros):
    g = 0.15
    for c, ancho, a in centros:
        g += a * np.exp(-((np.log2(fr) - np.log2(c)) / ancho) ** 2)
    return g


def soplo(nota, dur=0.4, vel=0.8, centros=((1600, 0.5, 1.0),), at=0.03, rel=0.07, vib=0.004, brillo=1.0, sop=0.0):
    """Viento (trompeta con sordina, fagot, metales): sierra aditiva con formantes; el brillo
    sube con la intensidad, como en los metales."""
    f = hz(nota)
    n = int((dur + rel + 0.02) * SR)
    tt = t(n)
    env = np.minimum(1, tt / at) * np.where(tt < dur, 1.0, np.maximum(0, 1 - (tt - dur) / rel))
    env *= 1 - 0.15 * np.minimum(1, tt / max(dur, 0.05))
    retardo = np.clip((tt - 0.15) / 0.2, 0, 1)
    w = 2 * np.pi * 5.3
    fase = 2 * np.pi * f * (tt - vib * retardo * np.cos(w * tt) / w)
    x = np.zeros(n)
    for k in range(1, 50):
        fr = k * f
        if fr > 12000:
            break
        a = formante(fr, centros) / k ** 0.9
        x += a * env ** (1 + (k - 1) * 0.25 / brillo) * np.sin(k * fase)
    if sop:
        x += sop * filtro(ruido(n), 'bandpass', [1500, 5000]) * env
    return vel * x


def trompeta_sordina(nota, dur=0.4, vel=0.8):
    return soplo(nota, dur, vel, centros=((1800, 0.45, 1.2), (3600, 0.4, 0.4)), at=0.025, brillo=0.9, sop=0.03) * 0.6


def trompeta(nota, dur=0.4, vel=0.8):
    return soplo(nota, dur, vel, centros=((1200, 0.9, 1.0), (2600, 0.6, 0.5)), at=0.02, brillo=1.4) * 0.55


def fagot(nota, dur=0.3, vel=0.8):
    return soplo(nota, dur, vel, centros=((480, 0.4, 1.3), (1150, 0.4, 0.5)), at=0.03, rel=0.05, vib=0.0, brillo=0.7) * 0.7


def cuerdas_stacc(nota, dur=0.15, vel=0.8):
    return soplo(nota, dur, vel, centros=((700, 1.2, 1.0), (2500, 0.6, 0.4)), at=0.012, rel=0.09, vib=0.003, brillo=1.0, sop=0.02) * 0.5


def acorde(fn, notas, *a, **k):
    partes = [fn(n, *a, **k) for n in notas]
    x = np.zeros(max(len(p) for p in partes))
    for p in partes:
        x[:len(p)] += p
    return x / np.sqrt(len(partes))


# ---------- Percusión ----------

def bombo(vel=0.8):
    n = int(0.45 * SR)
    tt = t(n)
    f = 48 + 90 * np.exp(-tt / 0.03)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.18)
    x[:300] += 0.3 * filtro(ruido(300), 'bandpass', [1000, 5000]) * np.exp(-np.arange(300) / 50)
    return vel * x


def timbal(vel=0.8, f0=95):
    n = int(0.6 * SR)
    tt = t(n)
    f = f0 * (1 + 0.25 * np.exp(-tt / 0.05))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.3)
    x += 0.2 * filtro(ruido(n), 'bandpass', [150, 900]) * np.exp(-tt / 0.06)
    return vel * x


def caja(vel=0.8, bordon=1.0):
    n = int(0.3 * SR)
    tt = t(n)
    x = 0.5 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.05)
    x += bordon * filtro(ruido(n), 'bandpass', [1200, 7000]) * np.exp(-tt / 0.09)
    return vel * x * 0.8


def charles(vel=0.5, abierto=False):
    n = int((0.35 if abierto else 0.08) * SR)
    tt = t(n)
    x = filtro(ruido(n), 'highpass', 7000, 4) * np.exp(-tt / (0.12 if abierto else 0.02))
    return vel * x


def escobilla(vel=0.5, largo=0.18):
    """Barrido de escobilla sobre la caja."""
    n = int((largo + 0.15) * SR)
    tt = t(n)
    env = np.minimum(1, tt / (largo * 0.6)) * np.exp(-np.maximum(0, tt - largo * 0.6) / 0.06)
    return vel * 0.5 * filtro(ruido(n), 'bandpass', [1800, 9000]) * env


def golpe_escobilla(vel=0.5):
    n = int(0.15 * SR)
    tt = t(n)
    return vel * 0.7 * filtro(ruido(n), 'bandpass', [1500, 8000]) * np.exp(-tt / 0.035)


def ride(vel=0.4, largo=1.2):
    n = int(largo * 1.5 * SR)
    tt = t(n)
    x = np.zeros(n)
    for fr, a in ((3150, 1), (4170, 0.8), (5240, 0.6), (6890, 0.5), (8440, 0.4), (2470, 0.5)):
        x += a * np.sin(2 * np.pi * fr * tt + RNG.uniform(0, 6))
    x = x * 0.12 + filtro(ruido(n), 'highpass', 5000, 2) * 0.6
    x *= np.exp(-tt / (largo * 0.35)) * (1 + 1.5 * np.exp(-tt / 0.01))
    return vel * x * 0.5


def platillo(vel=0.7):
    n = int(2.5 * SR)
    tt = t(n)
    x = filtro(ruido(n), 'highpass', 3000, 2) * np.exp(-tt / 0.7) * (1 + 2 * np.exp(-tt / 0.02))
    return vel * x * 0.35


def madera(vel=0.6, f=1700):
    n = int(0.08 * SR)
    tt = t(n)
    x = (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 1.48 * tt)) * np.exp(-tt / 0.012)
    return vel * x


def aro(vel=0.6):
    n = int(0.1 * SR)
    tt = t(n)
    x = 0.6 * np.sin(2 * np.pi * 1750 * tt) * np.exp(-tt / 0.01) + 0.5 * np.sin(2 * np.pi * 480 * tt) * np.exp(-tt / 0.02)
    x += 0.4 * filtro(ruido(n), 'bandpass', [2000, 8000]) * np.exp(-tt / 0.008)
    return vel * x


# ---------- Mezcla ----------

class Pista:
    """Secuenciador: coloca sonidos en segundos o en tiempos (con swing opcional)."""

    def __init__(self, bpm, compases, swing=0.0, beats=4, cola=2.0):
        self.bpm, self.swing, self.beats = bpm, swing, beats
        self.dur = compases * beats * 60 / bpm
        self.x = np.zeros(int((self.dur + cola) * SR))

    def seg(self, tiempo):
        """tiempo en negras desde el principio; el swing retrasa las corcheas a contratiempo."""
        b = np.floor(tiempo)
        fr = tiempo - b
        if self.swing and abs(fr - 0.5) < 1e-6:
            fr = 0.5 + self.swing / 6  # swing=1 → tresillo (2/3)
        return (b + fr) * 60 / self.bpm

    def negra(self):
        return 60 / self.bpm

    def poner(self, tiempo, sonido, gan=1.0, en_seg=False):
        s = tiempo if en_seg else self.seg(tiempo)
        i = int(s * SR)
        if i < 0:
            sonido, i = sonido[-i:], 0
        fin = min(len(self.x), i + len(sonido))
        self.x[i:fin] += gan * sonido[:fin - i]

    def bucle(self):
        """Cierra el bucle: lo que suena después del final se suma al principio."""
        n = int(self.dur * SR)
        y = self.x[:n].copy()
        resto = self.x[n:]
        y[:len(resto)] += resto
        return y

    def corte(self, extra=0.0):
        n = int((self.dur + extra) * SR)
        return self.x[:n].copy()


def reverb(x, mezcla=0.15, largo=1.0, brillo=5000, bucle=False):
    n = int(largo * SR)
    tt = t(n)
    ir = filtro(ruido(n), 'lowpass', brillo) * np.exp(-tt / (largo / 5))
    ir[: int(0.012 * SR)] = 0
    ir /= np.sqrt(np.sum(ir ** 2))
    if bucle:
        h = fftconvolve(np.concatenate([x, x]), ir)[: 2 * len(x)]
        h = h[len(x):]
    else:
        h = fftconvolve(x, ir)[: len(x)]
    return x + mezcla * h


def suave(x, entrada=0.002, salida=0.02):
    x = x.copy()
    a, b = int(entrada * SR), int(salida * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)
    if b:
        x[-b:] *= np.linspace(1, 0, b)
    return x


def normalizar(x, pico_db=-1.0):
    return x * (10 ** (pico_db / 20) / (np.max(np.abs(x)) + 1e-9))


def comprimir(x, umbral=0.5, razon=3.0):
    """Compresor suave muestra a muestra (con envolvente) para dar cuerpo a la mezcla."""
    env = np.abs(x)
    k = int(0.01 * SR)
    env = np.convolve(env, np.ones(k) / k, mode='same')
    g = np.where(env > umbral, (umbral + (env - umbral) / razon) / (env + 1e-9), 1.0)
    return x * g
