"""
Saca candidatos de palabra + pista para el Impostor a partir de WordNet en español (MCR 3.0)
y una lista de frecuencias del español. Uso (ver README.md de esta carpeta):

  NLTK_DATA=<carpeta> python3 -I candidatos.py <mcr/wn-data-spa.tab> <es_50k.txt> > candidatos.json

La pista es el primer hiperónimo (subiendo en la jerarquía) que tenga un nombre en español
conocido y que no contenga la palabra ni esté contenido en ella.
"""
import sys, json, unicodedata
from nltk.corpus import wordnet as wn

TAB, FREQ = sys.argv[1], sys.argv[2]
CATS = json.load(open(__file__.replace('candidatos.py', 'categorias.json'), encoding='utf8'))

freq = {}
for i, l in enumerate(open(FREQ, encoding='utf8')):
    freq.setdefault(l.split()[0], i + 1)

SPA = {}
for l in open(TAB, encoding='utf8'):
    if l.startswith('#'): continue
    k, t, v = l.rstrip('\n').split('\t')
    if t == 'lemma': SPA.setdefault(k, []).append(v.replace('_', ' '))
es = lambda s: SPA.get('%08d-%s' % (s.offset(), s.pos()), [])
sin = lambda w: ''.join(c for c in unicodedata.normalize('NFD', w.lower()) if unicodedata.category(c) != 'Mn')

def debajo(raiz):
    vistos, pila = set(), [raiz]
    while pila:
        s = pila.pop()
        for h in s.hyponyms():
            if h not in vistos: vistos.add(h); pila.append(h)
    return vistos

def pista(s, palabra, prohibidas, lim):
    nivel = [s]
    for _ in range(6):
        nivel = [h for x in nivel for h in x.hypernyms()]
        for h in nivel:
            for l in es(h):
                if ' ' in l: continue
                a, b = sin(l), sin(palabra)
                if a in b or b in a or a in prohibidas: continue
                if freq.get(l.lower(), 10**9) <= lim: return l.lower()
    return None

out = {}
for cat, c in CATS.items():
    prohibidas = {sin(x) for x in c['nombre'].split()} | {sin(cat)}
    cand = {}
    for r in c['raices']:
        for s in debajo(wn.synset(r)):
            for l in es(s):
                if ' ' in l: continue
                f = freq.get(l.lower())
                if not f or f > c.get('limite', 20000): continue
                p = pista(s, l, prohibidas, 30000)
                if p and (l.lower() not in cand or f < cand[l.lower()][0]):
                    cand[l.lower()] = (f, p, s.name())
    out[cat] = [{'palabra': w, 'pista': p, 'frec': f, 'synset': n} for w, (f, p, n) in sorted(cand.items(), key=lambda x: x[1][0])]
json.dump(out, sys.stdout, ensure_ascii=False, indent=0)
