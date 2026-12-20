"""
Cortinillas y bucles de música del Impostor, compuestos aquí nota a nota (sintes.py los toca).
Cada pieza devuelve (señal, sonoridad objetivo en LUFS, es_bucle).
Los bucles se cierran sumando su cola al principio, así enlazan sin corte.
"""
import numpy as np

from sintes import (SR, Pista, acorde, aro, bombo, caja, charles, contrabajo, escobilla, fagot, golpe_escobilla,
                    madera, mazo, midi, pizzicato, platillo, reverb, ride, suave, timbal, trompeta,
                    trompeta_sordina, cuerdas_stacc, comprimir)

TIPOS = {'m': [0, 3, 7], 'm6': [0, 3, 7, 9], 'm7': [0, 3, 7, 10], '7': [0, 4, 7, 10], 'm7b5': [0, 3, 6, 10],
         'maj7': [0, 4, 7, 11], '6': [0, 4, 7, 9], 'M': [0, 4, 7], 'mmaj7': [0, 3, 7, 11]}


def cifrado(c):
    """'Dm6' → (raíz midi en la octava 2, intervalos)."""
    raiz = c[0] + (c[1] if len(c) > 1 and c[1] in '#b' else '')
    tipo = c[len(raiz):] or 'M'
    return midi(raiz + '2'), TIPOS[tipo]


def melodia(texto):
    """'0:A4:.5 .5:C5:.5 | ...' → [(compás, tiempo, nota, duración)]; '|' separa compases."""
    notas = []
    for i, compas in enumerate(texto.split('|')):
        for ev in compas.split():
            b, n, d = ev.split(':')
            notas.append((i, float(b), n, float(d)))
    return notas


def bajo_caminante(p, acordes, rng, desde=0, vel=0.75, gan=1.0):
    """Contrabajo de jazz: raíz, notas del acorde y una nota de paso hacia el siguiente."""
    for i, c in enumerate(acordes):
        r, iv = cifrado(c)
        sig, _ = cifrado(acordes[(i + 1) % len(acordes)])
        r = r + 12 if r < 38 else r
        sig = sig + 12 if sig < 38 else sig
        seg = r + iv[rng.integers(1, len(iv))]
        ter = r + iv[rng.integers(1, len(iv))] + (12 if rng.random() < 0.25 else 0)
        paso = sig + (1 if rng.random() < 0.5 else -1)
        for k, n in enumerate([r, seg, ter, paso]):
            p.poner((desde + i) * 4 + k, contrabajo(n, p.negra() * 0.9, vel * (1.05 if k == 0 else 0.9)), gan)


def bateria_jazz(p, compases, vel=0.5, ride_gan=1.0, esc_gan=1.0):
    for c in range(compases):
        for k in range(4):
            b = c * 4 + k
            p.poner(b, escobilla(vel * 0.5, p.negra() * 0.8), 0.6 * esc_gan)
            if k in (1, 3):
                p.poner(b, golpe_escobilla(vel), 0.9 * esc_gan)
            p.poner(b, ride(vel * (0.7 if k in (1, 3) else 0.55), 0.9), ride_gan)
            if k in (1, 3):
                p.poner(b + 0.5, ride(vel * 0.4, 0.6), ride_gan)
            if k == 1 or k == 3:
                p.poner(b, charles(vel * 0.35), 0.8)


def comping(p, acordes, rng, inst=mazo, vel=0.35, gan=1.0, desde=0):
    """Acordes del vibráfono en sitios distintos de cada compás (como un pianista de jazz)."""
    ritmos = [[(1.5, 0.4), (3, 0.6)], [(0, 1.2)], [(2.5, 0.4), (3.5, 0.4)], [(0.5, 0.4), (2, 1.0)]]
    for i, c in enumerate(acordes):
        r, iv = cifrado(c)
        voces = sorted(((r + x - 48) % 12) + 60 for x in iv[1:]) + [r + 24 + 12]
        for b, d in ritmos[rng.integers(len(ritmos))]:
            p.poner((desde + i) * 4 + b, acorde(inst, voces, d * p.negra(), vel), gan)


def tocar(p, notas, inst, vel=0.7, gan=1.0, desde=0):
    for c, b, n, d in notas:
        p.poner((desde + c) * 4 + b, inst(n, d * p.negra(), vel), gan)


def master(x, bucle=True, rev=0.18, largo=1.4):
    x = reverb(x, rev, largo, 5000, bucle=bucle)
    return comprimir(x / (np.max(np.abs(x)) + 1e-9), 0.5, 2.5)


# ---------- Bucles ----------

def musica_sala():
    """Jazz de salón noir, tranquilo: escobillas, contrabajo caminante y vibráfono (95 bpm)."""
    rng = np.random.default_rng(1)
    A = ['Dm6', 'Dm6', 'Gm7', 'Gm7', 'Em7b5', 'A7', 'Dm6', 'A7']
    acordes = A * 3
    p = Pista(95, len(acordes), swing=1.0)
    bajo_caminante(p, acordes, rng, vel=0.8)
    bateria_jazz(p, len(acordes), 0.45)
    comping(p, acordes, rng, vel=0.3, gan=0.7)
    m = melodia('1.5:A4:.5 2:C5:.5 2.5:D5:1.5 | 0:F5:1 1:E5:.5 1.5:D5:.5 2:C5:2 | 0.5:Bb4:.5 1:D5:.5 1.5:F5:1 3:E5:.5 3.5:D5:.5 |'
                '0:Bb4:3 | 1:G4:.5 1.5:Bb4:.5 2:Db5:1 3:C5:.5 3.5:Bb4:.5 | 0:A4:1 1:C#5:1 2:E5:1 3:G5:1 |'
                '0:F5:1.5 1.5:E5:.5 2:D5:2 | 0.5:C#5:.5 1:E5:.5 1.5:A4:2')
    tocar(p, m, mazo, 0.6, 1.0, desde=8)
    m2 = [(c, b, n.replace('5', '6').replace('4', '5'), d) for c, b, n, d in m[:9]]
    tocar(p, m2, mazo, 0.4, 0.8, desde=16)
    tocar(p, m[9:], mazo, 0.55, 1.0, desde=16)
    return master(p.bucle(), rev=0.2), -20, True


def musica_palabras():
    """Pulso mínimo de suspense: pizzicato grave, charles que hace tic tac y marimba suelta (100 bpm)."""
    rng = np.random.default_rng(2)
    acordes = ['Am', 'Am', 'F', 'E'] * 6
    p = Pista(100, len(acordes))
    escalas = {'Am': ['A4', 'C5', 'E5', 'B4'], 'F': ['A4', 'C5', 'F5', 'E5'], 'E': ['G#4', 'B4', 'E5', 'D5']}
    for i, c in enumerate(acordes):
        r, iv = cifrado(c)
        r = r + 12 if r < 40 else r
        for k in range(8):
            n = r + (iv[2] if k % 2 else 0) + (12 if k in (3, 7) else 0)
            p.poner(i * 4 + k / 2, pizzicato(n, 0.18, 0.55 if k % 2 else 0.75), 0.9)
        for k in range(16):
            p.poner(i * 4 + k / 4, charles(0.22 if k % 4 == 0 else 0.11), 0.7)
        if i % 4 == 0:
            p.poner(i * 4, contrabajo(r - 12 if r - 12 >= 28 else r, p.negra() * 7, 0.6), 0.8)
        if i % 2 == 1 and i > 1:
            for b in rng.choice([0, 1, 1.5, 2.5, 3], size=2, replace=False):
                p.poner(i * 4 + b, mazo(rng.choice(escalas[c]), 0.3, 0.45, 'marimba'), 0.8)
    return master(p.bucle(), rev=0.22), -22, True


def musica_debate():
    """Interrogatorio de dibujos animados: cuerdas en staccato, bajo pulsado y percusión que va
    subiendo por capas cada 8 compases (110 bpm)."""
    acordes = ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Dm', 'Gm', 'A'] * 4
    p = Pista(110, len(acordes))
    patron = [0, 0, 7, 0, 8, 7, 0, 7]
    for i, c in enumerate(acordes):
        capa = i // 8
        r, iv = cifrado(c)
        r3 = r + 24  # octava 4
        for k in range(8):
            iv_k = iv[min(2, [0, 0, 2, 0, 1, 2, 0, 2][k])] + (12 if k == 4 and capa >= 2 else 0)
            p.poner(i * 4 + k / 2, cuerdas_stacc(r3 + iv_k, 0.12, 0.8 if k % 2 == 0 else 0.6), 0.55)
            if capa >= 2:
                p.poner(i * 4 + k / 2, cuerdas_stacc(r3 + 12 + iv[[0, 1, 2, 1][k % 4]], 0.1, 0.5), 0.3)
        rb = r + 12 if r < 38 else r
        for b, n in ((0, rb), (1.5, rb), (2, rb + 7), (3.5, rb + 12 if capa % 2 else rb)):
            p.poner(i * 4 + b, pizzicato(n, 0.2, 0.9), 1.2)
            p.poner(i * 4 + b, contrabajo(n, 0.2, 0.6), 0.6)
        if capa >= 1:
            p.poner(i * 4, timbal(0.8, 90), 0.8)
            p.poner(i * 4 + 2, timbal(0.6, 110), 0.6)
            p.poner(i * 4 + 3.5, timbal(0.4, 130), 0.4)
        if capa >= 2:
            for k in range(16):
                p.poner(i * 4 + k / 4, charles(0.25 if k % 2 == 0 else 0.12), 0.8)
        if capa >= 3:
            for b in (1, 3):
                p.poner(i * 4 + b, caja(0.5), 0.6)
            if i % 2 == 1:
                p.poner(i * 4 + 3.75, caja(0.25, 0.6), 0.5)
        if i == len(acordes) - 1:
            for k in range(8):  # redoble breve para volver al principio
                p.poner(i * 4 + 2 + k / 4, caja(0.25 + k * 0.05), 0.6)
    return master(p.bucle(), rev=0.15), -20, True


def musica_votacion():
    """Cuenta atrás de concurso: pulso grave en cada tiempo, tic tac de madera y golpes de
    metales (120 bpm)."""
    acordes = ['Em', 'Em', 'C', 'B7'] * 5
    p = Pista(120, len(acordes))
    for i, c in enumerate(acordes):
        r, iv = cifrado(c)
        rb = r + 12 if r < 40 else r
        for k in range(4):
            p.poner(i * 4 + k, bombo(0.9), 0.9)
            p.poner(i * 4 + k, timbal(0.4, 75), 0.4)
        for k in range(8):
            p.poner(i * 4 + k / 2, madera(0.5 if k % 2 == 0 else 0.3, 1900 if k % 2 == 0 else 1500), 0.4)
            p.poner(i * 4 + k / 2, contrabajo(rb + (12 if k % 4 == 3 else 0), 0.2, 0.7), 0.8)
        voces = [r + 24 + x for x in iv[:3]] + [r + 36]
        golpes = [(0, 0.3), (2.5, 0.2), (3.5, 0.2)] if i % 2 == 0 else [(0, 0.3), (1.5, 0.2), (3, 0.5)]
        for b, d in golpes:
            p.poner(i * 4 + b, acorde(trompeta, voces, d, 0.8), 0.5)
        if i % 4 == 3:
            p.poner(i * 4 + 3, caja(0.6), 0.6)
            p.poner(i * 4 + 3.5, caja(0.7), 0.6)
    return master(p.bucle(), rev=0.12), -19, True


def musica_final():
    """Swing alegre de caso cerrado: trompeta con sordina, contrabajo caminante y escobillas (120 bpm)."""
    rng = np.random.default_rng(5)
    A = ['F6', 'D7', 'Gm7', 'C7', 'F6', 'D7', 'Gm7', 'C7']
    B = ['Bb7', 'Bb7', 'F6', 'F6', 'G7', 'G7', 'Gm7', 'C7']
    acordes = A + A + B + A
    p = Pista(120, len(acordes), swing=1.0)
    bajo_caminante(p, acordes, rng, vel=0.8)
    bateria_jazz(p, len(acordes), 0.55, ride_gan=1.1)
    comping(p, acordes, rng, vel=0.28, gan=0.6)
    a = melodia('0:C5:.5 .5:D5:.5 1:F5:1 2:A5:1.5 3.5:F5:.5 | 0:F#5:1 1:A5:.5 1.5:F#5:.5 2:D5:2 |'
                '0:Bb4:.5 .5:D5:.5 1:G5:1 2:F5:.5 2.5:D5:.5 3:Bb4:1 | 0:E5:1.5 1.5:G5:.5 2:Bb5:1 3:A5:.5 3.5:G5:.5 |'
                '0:F5:1 1:C5:.5 1.5:D5:.5 2:F5:1 3:A5:1 | 0:C6:1.5 1.5:A5:.5 2:F#5:1 3:D5:1 |'
                '0:G5:1 1:Bb5:1 2:E5:1 3:G5:1 | 0:F5:2.5')
    b = melodia('0:D5:.5 .5:F5:.5 1:Ab5:1 2:F5:1 3:D5:1 | 0:Ab5:1 1:G5:.5 1.5:F5:.5 2:D5:2 |'
                '0:C5:.5 .5:F5:.5 1:A5:1 2:C6:1.5 | 0:A5:1 1:F5:1 2:C5:2 |'
                '0:B4:.5 .5:D5:.5 1:F5:1 2:G5:1 3:B5:1 | 0:A5:1 1:G5:.5 1.5:F5:.5 2:D5:2 |'
                '0:Bb4:1 1:D5:1 2:G5:1 3:F5:1 | 0:E5:1 1:G5:1 2:C5:1 3:E5:1')
    tocar(p, a, trompeta_sordina, 0.8, 1.1, desde=0)
    tocar(p, a, trompeta_sordina, 0.8, 1.1, desde=8)
    tocar(p, b, trompeta_sordina, 0.75, 1.0, desde=16)
    tocar(p, a, trompeta_sordina, 0.8, 1.1, desde=24)
    return master(p.bucle(), rev=0.18), -19, True


# ---------- Cortinillas ----------

def inicio():
    """Golpe de cine negro con humor: bajo cromático, trompeta con sordina y acorde final seco."""
    p = Pista(100, 3, cola=2.0)
    for k, n in enumerate(['D2', 'F2', 'G#2', 'A2']):
        p.poner(k, contrabajo(n, 0.5, 0.9), 1.2)
        p.poner(k, golpe_escobilla(0.5), 0.6)
    for b, n, d in ((0.5, 'A4', .5), (1, 'C5', .5), (1.5, 'D5', .5), (2, 'Ab4', 1.5), (3.5, 'A4', .3)):
        p.poner(b, trompeta_sordina(n, d * p.negra(), 0.8), 1.0)
    final = 4.5
    p.poner(final, contrabajo('D2', 0.3, 1.0), 1.3)
    p.poner(final, acorde(trompeta_sordina, ['C#5', 'F5', 'A5', 'D6'], 0.28, 0.9), 1.0)
    p.poner(final, acorde(mazo, ['D4', 'F4', 'A4', 'C#5'], 0.6, 0.6), 0.8)
    p.poner(final, bombo(1.0), 1.0)
    p.poner(final, platillo(0.6), 0.6)
    p.poner(final, caja(0.8), 0.6)
    x = p.corte(1.2)
    x = reverb(x, 0.2, 1.2)
    return suave(x[: int(4.6 * SR)], 0.002, 0.6), -15, False


def ganan_inocentes():
    """Fanfarria triunfal de metales con caja, como de policía de dibujos."""
    p = Pista(132, 3, cola=2.5)
    for k in range(18):  # redoble de caja que crece
        p.poner(k / 6, caja(0.15 + k * 0.02, 0.9), 0.5)
    t3 = 1 / 3
    voces = [(0, ['D4', 'F4']), (t3, ['D4', 'F4']), (2 * t3, ['D4', 'F4']), (1, ['D4', 'F4', 'Bb4']),
             (1.75, ['Eb4', 'G4', 'C5']), (2.25, ['F4', 'Bb4', 'D5']), (2.75, ['A4', 'C5', 'F5'])]
    durs = [0.25, 0.25, 0.25, 0.6, 0.45, 0.45, 0.4]
    for (b, notas), d in zip(voces, durs):
        p.poner(b, acorde(trompeta, notas, d * p.negra(), 0.9), 1.0)
    final = 3.25
    p.poner(final, acorde(trompeta, ['Bb4', 'D5', 'F5', 'Bb5'], 1.4, 1.0), 1.1)
    p.poner(final, contrabajo('Bb1', 1.2, 1.0), 1.2)
    p.poner(final, bombo(1.0), 1.0)
    p.poner(final, platillo(0.9), 0.8)
    p.poner(final, caja(1.0), 0.7)
    p.poner(final, mazo('Bb6', 1.0, 0.4, 'glock'), 0.6)
    for b, n in ((0, 'Bb1'), (1, 'F2'), (1.75, 'C2'), (2.25, 'D2'), (2.75, 'F2')):
        p.poner(b, contrabajo(n, 0.25, 0.9), 1.0)
    x = reverb(p.corte(2.0), 0.2, 1.3)
    return suave(x[: int(3.9 * SR)], 0.002, 0.5), -15, False


def gana_impostor():
    """Risa de villano travieso: fagot y pizzicato que bajan a saltitos y un «buah» final."""
    p = Pista(150, 3, cola=2.0)
    risa = ['E4', 'D#4', 'D4', 'C#4', 'C4', 'B3', 'Bb3', 'A3']
    for k, n in enumerate(risa):
        b = k * 0.5 + (0.12 if k % 2 else 0)
        p.poner(b, fagot(n, 0.16, 0.9 if k % 2 == 0 else 0.7), 1.0)
        p.poner(b, pizzicato(midi(n) + 12, 0.15, 0.8), 0.8)
    p.poner(4.3, fagot('E2', 0.9, 1.0), 1.2)
    p.poner(4.3, acorde(pizzicato, ['E2', 'B2', 'E3', 'G3'], 0.5, 1.0), 1.0)
    p.poner(4.3, contrabajo('E1', 0.8, 0.9), 0.9)
    p.poner(5.3, mazo('D#6', 0.4, 0.35, 'glock'), 0.5)
    x = reverb(p.corte(2.0), 0.18, 1.1)
    return suave(x[: int(3.8 * SR)], 0.002, 0.5), -15, False


PIEZAS = {
    'inicio': inicio,
    'ganan-inocentes': ganan_inocentes,
    'gana-impostor': gana_impostor,
    'musica-sala': musica_sala,
    'musica-palabras': musica_palabras,
    'musica-debate': musica_debate,
    'musica-votacion': musica_votacion,
    'musica-final': musica_final,
}
