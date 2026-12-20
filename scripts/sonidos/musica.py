"""
Cortinillas del Impostor, compuestas aquí nota a nota (sintes.py las toca).
Cada pieza devuelve (señal, sonoridad objetivo en LUFS, es_bucle).
La música de fondo no sale de aquí: son pistas de Suno preparadas con bucle.py.
"""
from sintes import (SR, Pista, acorde, bombo, caja, contrabajo, fagot, golpe_escobilla, mazo, midi,
                    pizzicato, platillo, reverb, suave, trompeta, trompeta_sordina)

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
}
