# 영상 타이밍에 맞춘 효과음·비트 (직접 합성, 외부 음원 없음)
import numpy as np, wave
SR, DUR = 44100, 12
mix = np.zeros(SR * DUR)
rng = np.random.default_rng(1)

def add(at, sig):
    i = int(at * SR); n = min(len(sig), len(mix) - i)
    mix[i:i+n] += sig[:n]

def t(d): return np.arange(int(d * SR)) / SR

def kick(v=1.0):
    x = t(.4); f = 45 + 110 * np.exp(-x * 30)
    return v * np.sin(2*np.pi*np.cumsum(f)/SR) * np.exp(-x * 9)

def noise(d, decay, v):
    x = t(d); n = np.diff(rng.standard_normal(len(x) + 1))
    return v * n * np.exp(-x * decay)

def tone(freq, d=.25, v=.25, decay=12):
    x = t(d)
    return v * (np.sin(2*np.pi*freq*x) + .3*np.sin(4*np.pi*freq*x)) * np.exp(-x * decay) * np.minimum(1, x*300)

def whoosh(d, v):
    x = t(d); return v * rng.standard_normal(len(x)) * (x / d) ** 3 * .5

for i, f in enumerate([523, 659, 784, 1047]): add(.45 + i*.25, tone(f))       # 2027
for at in (1.75, 2.75):                                                        # 1, 4
    add(at - .25, whoosh(.25, .5)); add(at, kick(1)); add(at, noise(.3, 14, .2))
for i, at in enumerate([2.2, 2.4, 2.5]): add(at, tone(880, .12, .2 - i*.04, 30))  # 점
for i, f in enumerate([587, 740, 880]): add(3.3 + i*.25, tone(f))              # 월요일
for i, f in enumerate([523, 587, 659, 698, 784, 880]):                         # 천원의 아침밥
    add(4.25 + i*.25 + (.25 if i >= 3 else 0), tone(f, .3, .3))
for at in np.arange(3.0, 6.0, .5): add(at, kick(.45))
for at in np.arange(3.25, 6.0, .25): add(at, noise(.06, 60, .08))
for at, v in ((6.25, 1.3), (6.75, 1.2), (7.25, 1.1)):                          # 시 작 !
    add(at - .2, whoosh(.2, .7)); add(at, kick(v)); add(at, noise(.5, 9, .3))
for f in (262, 330, 392): add(7.25, tone(f, 1.0, .15, 3))
add(7.75, whoosh(.25, .4)); add(8.0, kick(.7))
for i in range(11): add(8.45 + i*.045, noise(.03, 120, .15))                   # 시간 표기
for at in np.arange(9.0, 11.0, .5):
    add(at, kick(.8)); add(at + .25, noise(.08, 50, .18))
for i, f in enumerate([523, 659, 784, 659, 784, 988, 880, 988]): add(9 + i*.25, tone(f, .25, .22))
add(11.0, kick(1.2))
for f in (523, 659, 784, 1047): add(11.0, tone(f, 1.0, .18, 3))

mix = np.tanh(mix * .9); mix /= np.abs(mix).max() / .89
mix[-int(.15*SR):] *= np.linspace(1, 0, int(.15*SR))
with wave.open('sound.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype('<i2').tobytes())
