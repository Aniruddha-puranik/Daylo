#!/usr/bin/env python3
"""
Synthesizes every Daylo sound from scratch (no recordings, nothing to license) and writes compressed files to
public/sounds plus src/lib/sound-files.json.

    python scripts/sounds/make_sounds.py              # everything
    python scripts/sounds/make_sounds.py rain bowls   # only these
    python scripts/sounds/make_sounds.py --spectrograms <dir>   # also save spectrogram images for checking

Needs numpy and ffmpeg. Soundscapes are built as perfect loops: every noise, modulation, event and reverb tail wraps
around the end of the loop, and steady tones complete a whole number of cycles. Each file holds the loop plus its
first few seconds again, so the player can overlap copies with a crossfade between identical audio (no seam, even
with MP3 padding).
"""
import json
import os
import re
import subprocess
import sys
import wave

import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'public', 'sounds')
WORK = os.path.join(HERE, 'out')
MANIFEST = os.path.join(ROOT, 'src', 'lib', 'sound-files.json')
TAIL = 3.0  # seconds repeated at the end of each loop file, used for the crossfade
AMBIENT_LUFS = -20.0

rng = np.random.default_rng(20261216)


# ---------------------------------------------------------------- building blocks
def freqs(n):
    return np.fft.rfftfreq(n, 1 / SR)


def white(n):
    return rng.standard_normal(n)


def shape(x, gain):
    """Filters x by a magnitude response given as a function of frequency. Circular, so loops stay seamless."""
    return np.fft.irfft(np.fft.rfft(x) * gain(freqs(len(x))), len(x))


def band(f, lo=None, hi=None, order=2):
    g = np.ones_like(f)
    if lo:
        g = g / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    if hi:
        g = g / np.sqrt(1 + (f / hi) ** (2 * order))
    return g


def tilt(f, db_per_octave, ref=1000.0):
    return (np.maximum(f, 20) / ref) ** (db_per_octave / 6.0206)


def bump(f, center, width_octaves, gain_db):
    return 10 ** (gain_db / 20 * np.exp(-0.5 * (np.log2(np.maximum(f, 1) / center) / width_octaves) ** 2))


def unit(x):
    return x / (np.sqrt(np.mean(x**2)) + 1e-12)


def noise(n, gain):
    return unit(shape(white(n), gain))


def wobble(n, rate, depth=1.0):
    """Smooth random movement slower than `rate` Hz, zero mean, unit RMS times depth. Loops seamlessly."""
    x = shape(white(n), lambda f: band(f, None, rate, 4))
    x -= x.mean()
    return unit(x) * depth


def pan_gains(p):
    a = (p + 1) * np.pi / 4
    return np.cos(a), np.sin(a)


def place(buf, sig, start):
    """Adds sig into buf at sample `start`, wrapping past the end (circular)."""
    n = len(buf)
    sig = sig[:n]
    s = int(round(start)) % n
    end = s + len(sig)
    if end <= n:
        buf[s:end] += sig
    else:
        k = n - s
        buf[s:] += sig[:k]
        buf[: end - n] += sig[k:]


def place_st(st, sig, start, pan=0.0, gain=1.0):
    gl, gr = pan_gains(pan)
    place(st[0], sig * gain * gl, start)
    place(st[1], sig * gain * gr, start)


def env_ad(n, attack, decay):
    t = np.arange(n) / SR
    return (1 - np.exp(-t / max(attack, 1e-5))) * np.exp(-t / decay)


def sweep(f_start, f_end, dur, curve=1.0):
    """Instantaneous phase of a tone gliding from f_start to f_end."""
    n = int(dur * SR)
    x = np.linspace(0, 1, n, endpoint=False) ** curve
    f = f_start + (f_end - f_start) * x
    return 2 * np.pi * np.cumsum(f) / SR


def lowpassed(sig, hi, order=2):
    pad = np.concatenate([sig, np.zeros(2048)])
    return shape(pad, lambda f: band(f, None, hi, order))


def short_shaped(sig, gain):
    pad = np.concatenate([sig, np.zeros(1024)])
    return shape(pad, gain)


def reverb(st, seconds, wet, damp=4500, lo=150, predelay=0.012, circular=True):
    """Stereo reverb from decaying, darkening noise impulse responses (one per side, so it sounds wide)."""
    n = st.shape[1]
    length = int(seconds * SR * 1.25)
    t = np.arange(length) / SR
    out = np.empty_like(st)
    for c in range(2):
        ir = white(length) * np.exp(-6.9 * t / seconds)
        # Higher frequencies die away faster: blend a bright early part into a dark late part.
        bright = shape(ir, lambda f: band(f, lo, damp * 2, 1))
        dark = shape(ir, lambda f: band(f, lo, damp * 0.6, 1))
        mixw = np.exp(-t / (seconds * 0.25))
        ir = bright * mixw + dark * (1 - mixw)
        ir[: int(predelay * SR)] = 0
        ir /= np.sqrt(np.sum(ir**2))
        if circular:
            wet_sig = np.fft.irfft(np.fft.rfft(st[c]) * np.fft.rfft(ir, n), n)
            out[c] = st[c] + wet * wet_sig
        else:
            m = n + length
            size = 1 << (m - 1).bit_length()
            wet_sig = np.fft.irfft(np.fft.rfft(st[c], size) * np.fft.rfft(ir, size), size)[:n]
            out[c] = st[c] + wet * wet_sig
    return out


def mix(*layers):
    """Sums (weight, stereo layer) pairs after scaling each layer to unit RMS."""
    total = None
    for weight, layer in layers:
        scaled = layer / (np.sqrt(np.mean(layer**2)) + 1e-12) * weight
        total = scaled if total is None else total + scaled
    return total


def loop_tone(f, D):
    """A frequency nudged so a whole number of cycles fits the loop: steady tones never click at the seam."""
    return max(1, round(f * D)) / D


# ---------------------------------------------------------------- soundscapes
def rain(D=40.0):
    n = int(D * SR)
    intensity = 1 + wobble(n, 0.08, 0.10)
    wash = np.array([noise(n, lambda f: band(f, 280, 11000, 2) * tilt(f, -2.5) * bump(f, 3800, 1.0, 5)) for _ in range(2)])
    wash *= intensity

    def drop_kernel():
        if rng.random() < 0.55:  # a tiny tick of water on a hard surface
            m = int(SR * 0.006)
            t = np.arange(m) / SR
            k = white(m) * np.exp(-t / rng.uniform(0.0006, 0.0018))
            fc = rng.uniform(2500, 9000)
            k = short_shaped(k, lambda f: bump(f, fc, 0.6, 12) * band(f, 1200, None, 2))
        else:  # a tiny bubble: drops landing on water ring briefly as they trap air
            m = int(SR * 0.03)
            t = np.arange(m) / SR
            f0, tau = rng.uniform(1800, 5200), rng.uniform(0.002, 0.007)
            k = np.sin(2 * np.pi * np.cumsum(f0 * (1 + rng.uniform(0.05, 0.2) * t / tau)) / SR)
            k *= np.exp(-t / tau) * (1 - np.exp(-t / 0.0003))
        return k / np.max(np.abs(k))

    fine = np.zeros((2, n))
    for _ in range(16):
        spectrum = np.fft.rfft(drop_kernel(), n)
        for c in range(2):
            count = int(D * 1000 / 16)
            impulses = np.zeros(n)
            np.add.at(impulses, rng.integers(0, n, count), rng.lognormal(0, 0.9, count))
            fine[c] += np.fft.irfft(np.fft.rfft(impulses * intensity) * spectrum, n)

    near = np.zeros((2, n))
    for _ in range(int(D * 5)):  # closer, heavier drops on a sill and leaves
        m = int(SR * 0.05)
        t = np.arange(m) / SR
        f1 = rng.uniform(1100, 3200)
        k = sum(a * np.sin(2 * np.pi * f1 * r * t + rng.uniform(0, 6)) * np.exp(-t / tau)
                for r, a, tau in ((1, 1, rng.uniform(0.004, 0.01)), (1.63, 0.5, 0.004), (2.37, 0.3, 0.003)))
        k += 0.5 * np.sin(2 * np.pi * rng.uniform(180, 320) * t) * np.exp(-t / 0.006)
        k += 0.6 * white(m) * np.exp(-t / 0.0008)
        place_st(near, k * (1 - np.exp(-t / 0.0004)), rng.uniform(0, D) * SR, rng.uniform(-0.8, 0.8), rng.lognormal(0, 0.6))

    drip = np.zeros((2, n))
    t0 = 0.3
    pitch = rng.uniform(950, 1250)
    while t0 < D:  # a gutter dripping steadily off to the left
        m = int(SR * 0.15)
        t = np.arange(m) / SR
        f0 = pitch * rng.uniform(0.9, 1.1)
        k = np.sin(2 * np.pi * np.cumsum(f0 * (1 + 2.5 * t)) / SR) * np.exp(-t / rng.uniform(0.018, 0.03))
        k += 0.3 * white(m) * np.exp(-t / 0.002)
        place_st(drip, k * (1 - np.exp(-t / 0.0005)), t0 * SR, -0.65, rng.uniform(0.6, 1.0))
        t0 += rng.uniform(1.3, 2.0)

    st = mix((1.0, wash), (0.8, fine), (0.5, near), (0.16, drip))
    return reverb(st, 0.9, 0.22, damp=5000)


def waves(D=60.0):
    n = int(D * SR)
    edges = [30, 90, 220, 500, 1100, 2400, 5000, 10000, 16000]
    approach = [1.0, 0.9, 0.6, 0.35, 0.18, 0.08, 0.04, 0.02]
    crash = [0.7, 0.85, 1.0, 1.0, 0.95, 0.85, 0.6, 0.35]
    decay = [2.0, 2.4, 2.8, 3.4, 4.2, 5.0, 5.2, 4.5]
    level = [1.0, 0.95, 0.75, 0.55, 0.4, 0.28, 0.17, 0.09]
    bands = len(approach)
    env = np.zeros((2, bands, n))
    s = rng.uniform(0, 2)
    while s < D - 4:
        strength, pan, tc = rng.uniform(0.6, 1.0), rng.uniform(-0.45, 0.45), rng.uniform(3.0, 4.4)
        gl, gr = pan_gains(pan)
        tau = np.arange(int((tc + 18) * SR)) / SR
        after = tau >= tc
        dt = np.maximum(tau - tc, 0)
        for b in range(bands):
            rise = approach[b] * np.clip(tau / tc, 0, 1) ** (1.5 + b * 0.7)
            hit = crash[b] * (1 - np.exp(-dt / (0.14 + 0.3 * (bands - b) / bands))) * np.exp(-dt / decay[b])
            e = strength * np.where(after, approach[b] * np.exp(-dt / 0.9) + hit, rise)
            place(env[0, b], e * gl, s * SR)
            place(env[1, b], e * gr, s * SR)
        s += rng.uniform(8.0, 12.5)

    out = np.zeros((2, n))
    for b in range(bands):
        lo, hi = edges[b], edges[b + 1]
        flutter = 1 + wobble(n, 9, 0.35) if b >= 4 else 1
        bed = 0.12 if b < 3 else 0.03
        for c in range(2):
            out[c] += (env[c, b] * flutter + bed) * noise(n, lambda f: band(f, lo, hi, 3)) * level[b]

    fizz = np.zeros((2, n))  # foam and sand: bubbles popping as each wave drains back
    foam = env[:, 6].sum(0)
    foam /= foam.max()
    candidates = rng.integers(0, n, int(D * 2500))
    kept = candidates[rng.random(len(candidates)) < foam[candidates] ** 1.5]
    m = int(SR * 0.006)
    t = np.arange(m) / SR
    for pos in kept:
        k = np.sin(2 * np.pi * rng.uniform(3000, 9000) * t) * np.exp(-t / rng.uniform(0.0005, 0.0015))
        place_st(fizz, k, pos, rng.uniform(-0.7, 0.7), rng.lognormal(0, 0.7))

    st = mix((1.0, out), (0.22, fizz))
    st = np.array([shape(ch, lambda f: band(f, 25, 12000, 2)) for ch in st])
    return reverb(st, 2.0, 0.12, damp=6000)


def drift(D=48.0):
    n = int(D * SR)
    t = np.arange(n) / SR
    chords = [  # F maj9, A min9, D min9, C add9: warm, unresolved, never sad
        [87.31, 130.81, 220.0, 329.63, 392.0],
        [110.0, 164.81, 246.94, 261.63, 392.0],
        [146.83, 220.0, 261.63, 329.63, 349.23],
        [130.81, 196.0, 293.66, 329.63, 392.0],
    ]
    seg, fade = D / len(chords), 6.0
    brightness = 0.5 + 0.5 * np.tanh(wobble(n, 0.05, 1.2))
    out = np.zeros((2, n))
    for i, chord in enumerate(chords):
        d = ((t - (i + 0.5) * seg + D / 2) % D) - D / 2
        w = np.sin(np.clip((seg / 2 + fade / 2 - np.abs(d)) / fade, 0, 1) * np.pi / 2) ** 2
        for f in chord:
            for cents, pan in ((-7, -0.55), (0, 0.0), (7, 0.55)):
                base = loop_tone(f * 2 ** (cents / 1200), D)
                drift_ = wobble(n, 0.15, 0.0012)
                phase = 2 * np.pi * np.cumsum(base * (1 + drift_)) / SR + rng.uniform(0, 6.28)
                voice = np.zeros(n)
                for k in range(1, 9):
                    a = 1 / k**1.7 * (1 if k <= 2 else 0.3 + 0.7 * brightness)
                    voice += a * np.sin(k * phase + rng.uniform(0, 6.28))
                gl, gr = pan_gains(pan)
                out[0] += voice * w * gl
                out[1] += voice * w * gr
    air = np.array([noise(n, lambda f: band(f, 400, 3500, 2) * tilt(f, -3)) for _ in range(2)]) * (0.6 + 0.4 * np.tanh(wobble(n, 0.07, 1.5)))
    st = mix((1.0, out), (0.07, air))
    st = np.array([shape(ch, lambda f: band(f, 40, 5000, 2)) for ch in st])
    return reverb(st, 4.5, 0.55, damp=3200)


def bird_call(kind):
    """One call of a made-up but natural-sounding songbird, as a mono array."""
    parts = []

    def syllable(f0, f1, dur, curve=1.0, vib=0.0, harmonics=((1, 1.0), (2, 0.1))):
        phase = sweep(f0, f1, dur, curve)
        m = len(phase)
        tt = np.arange(m) / SR
        if vib:
            phase = phase + vib * np.sin(2 * np.pi * rng.uniform(30, 55) * tt)
        e = np.sin(np.pi * np.arange(m) / m) ** 1.4
        return sum(a * np.sin(k * phase) for k, a in harmonics) * e

    gap = lambda s: np.zeros(int(s * SR))  # noqa: E731
    if kind == 'warbler':  # a varied run of whistled notes
        words = [(rng.uniform(2400, 3600), rng.uniform(2600, 4200), rng.uniform(0.08, 0.16)) for _ in range(3)]
        for _ in range(rng.integers(4, 8)):
            f0, f1, d = words[rng.integers(0, 3)]
            parts += [syllable(f0 * rng.uniform(0.97, 1.03), f1, d, rng.choice([0.6, 1.0, 1.8]), vib=0.4), gap(rng.uniform(0.04, 0.11))]
    elif kind == 'trill':
        for _ in range(rng.integers(14, 24)):
            parts += [syllable(6200, 4300, 0.028, 0.7), gap(0.016)]
    elif kind == 'feebee':  # two clear whistles, the second lower
        parts = [syllable(3950, 3850, 0.32, vib=0.15), gap(0.12), syllable(3350, 3280, 0.38, vib=0.15)]
    elif kind == 'dove':  # soft low coos, a little breathy
        for f0, f1, d in ((470, 520, 0.35), (560, 515, 0.6), (470, 455, 0.32), (465, 450, 0.32)):
            s = syllable(f0, f1, d, harmonics=((1, 1.0), (2, 0.22), (3, 0.06)))
            s += 0.12 * lowpassed(white(len(s)), 900)[: len(s)] * np.sin(np.pi * np.arange(len(s)) / len(s))
            parts += [s, gap(rng.uniform(0.15, 0.3))]
    elif kind == 'woodpecker':  # a distant drum roll on a hollow branch
        for i in range(16):
            m = int(SR * 0.05)
            tt = np.arange(m) / SR
            knock = np.sin(2 * np.pi * 1150 * tt) * np.exp(-tt / 0.006) + 0.6 * np.sin(2 * np.pi * 620 * tt) * np.exp(-tt / 0.01)
            knock += 0.4 * white(m) * np.exp(-tt / 0.0007)
            parts += [knock[: int(SR / 18)] * (1 - i / 22)]
    return np.concatenate(parts)


def forest(D=60.0):
    n = int(D * SR)
    gust = 0.55 + 0.45 * np.tanh(wobble(n, 0.06, 1.3))
    leaves = np.array([noise(n, lambda f: band(f, 1500, 9000, 2) * bump(f, 3500, 1, 4) * tilt(f, -3)) * (1 + wobble(n, 14, 0.45)) for _ in range(2)])
    low = np.array([noise(n, lambda f: band(f, 70, 600, 2) * tilt(f, -4)) for _ in range(2)])
    wind = 0.65 * leaves * gust**1.5 + 0.45 * low * gust

    birds = np.zeros((2, n))
    singers = [  # kind, pan, distance (0 near .. 1 far), seconds between songs
        ('warbler', -0.4, 0.3, (6, 9)), ('warbler', 0.6, 0.7, (8, 12)), ('feebee', 0.2, 0.5, (9, 13)),
        ('trill', -0.7, 0.6, (14, 20)), ('dove', 0.5, 0.85, (22, 30)), ('woodpecker', -0.2, 0.9, (60, 60)),
    ]
    for kind, pan, dist, (a, b) in singers:
        at = rng.uniform(0, a)
        while at < D:
            call = bird_call(kind)
            call = lowpassed(call, 11000 - 6500 * dist)
            place_st(birds, call / np.max(np.abs(call)), at * SR, pan + rng.uniform(-0.05, 0.05), 1 / (1 + 3 * dist))
            at += rng.uniform(a, b)
    birds = reverb(birds, 1.7, 0.45, damp=5000)
    st = mix((1.0, wind), (1.1, birds))
    return st


def stream(D=40.0):
    n = int(D * SR)
    rate = 0.6 + 0.4 * np.tanh(wobble(n, 0.4, 1.4))
    wash = np.array([noise(n, lambda f: band(f, 120, 3800, 2) * tilt(f, -3) * bump(f, 700, 1.0, 4)) for _ in range(2)]) * (0.8 + 0.2 * rate)
    bubbles = np.zeros((2, n))
    count = int(D * 320)
    times = rng.uniform(0, D, count)
    keep = rng.random(count) < rate[(times * SR).astype(int) % n]
    for at in times[keep]:  # Minnaert bubbles: a falling drop traps air, which rings and rises in pitch
        f0 = float(np.clip(rng.lognormal(np.log(650), 0.5), 180, 2800))
        tau = 0.012 * (650 / f0) ** 0.7 * rng.uniform(0.7, 1.4)
        m = int(SR * tau * 6)
        tt = np.arange(m) / SR
        k = np.sin(2 * np.pi * np.cumsum(f0 * (1 + rng.uniform(0.08, 0.5) * tt / tau)) / SR) * np.exp(-tt / tau) * (1 - np.exp(-tt / 0.0004))
        place_st(bubbles, k, at * SR, rng.uniform(-0.7, 0.7), rng.lognormal(0, 0.5) * (f0 / 650) ** -0.3)
    st = mix((0.45, wash), (1.0, bubbles))
    return reverb(st, 0.8, 0.18, damp=5000)


def fireplace(D=40.0):
    n = int(D * SR)
    flicker = 0.7 + 0.3 * np.tanh(wobble(n, 4, 1.2))
    roar = np.array([noise(n, lambda f: band(f, 30, 220, 2) * tilt(f, -3)) for _ in range(2)]) * flicker
    hiss = np.array([noise(n, lambda f: band(f, 2000, 9000, 2)) for _ in range(2)]) * (0.6 + 0.4 * np.tanh(wobble(n, 0.3, 1.5)))
    crackle = np.zeros((2, n))

    def click():
        m = int(SR * rng.uniform(0.002, 0.006))
        tt = np.arange(m) / SR
        k = white(m) * np.exp(-tt / rng.uniform(0.0003, 0.0012))
        return short_shaped(k, lambda f: band(f, 1500, 12000, 2))

    for _ in range(int(D * 1.6)):  # bursts of crackles as sap pockets burst
        at, pan = rng.uniform(0, D), rng.uniform(-0.6, 0.6)
        for _ in range(rng.integers(3, 16)):
            place_st(crackle, click(), (at + rng.uniform(0, 0.3)) * SR, pan + rng.uniform(-0.1, 0.1), min(rng.pareto(2.5) + 0.2, 4.0))
    for _ in range(int(D * 8)):
        place_st(crackle, click(), rng.uniform(0, D) * SR, rng.uniform(-0.7, 0.7), 0.3 * min(rng.pareto(3) + 0.1, 3.0))
    for _ in range(int(D * 0.2)):  # an occasional louder pop of the wood
        m = int(SR * 0.08)
        tt = np.arange(m) / SR
        f1 = rng.uniform(350, 1100)
        k = np.sin(2 * np.pi * f1 * tt) * np.exp(-tt / 0.012) + 0.5 * np.sin(2 * np.pi * f1 * 2.3 * tt) * np.exp(-tt / 0.006)
        snap = click()
        k = 0.6 * k + 2 * np.pad(snap, (0, max(0, m - len(snap))))[:m]
        place_st(crackle, k, rng.uniform(0, D) * SR, rng.uniform(-0.5, 0.5), 1.6)
    st = mix((1.0, roar), (0.25, hiss), (0.9, crackle))
    return reverb(st, 0.6, 0.2, damp=4000)


def night(D=48.0):
    n = int(D * SR)
    crickets = np.zeros((2, n))
    for _ in range(5):
        f = rng.uniform(4300, 5200)
        period, pulses, pulse_rate = rng.uniform(0.55, 0.9), int(rng.integers(3, 5)), rng.uniform(25, 34)
        pan, dist = rng.uniform(-0.8, 0.8), rng.uniform(0.1, 0.9)
        m = int(SR * (pulses / pulse_rate + 0.02))
        tt = np.arange(m) / SR
        gate = sum(np.exp(-0.5 * ((tt - 0.01 - j / pulse_rate) / 0.0045) ** 2) for j in range(pulses))
        chirp = (np.sin(2 * np.pi * f * tt) + 0.15 * np.sin(4 * np.pi * f * tt)) * gate
        chirp = lowpassed(chirp, 12000 - 5000 * dist)
        at = rng.uniform(0, period)
        while at < D:
            place_st(crickets, chirp * rng.uniform(0.85, 1.0), at * SR, pan, 1 / (1 + 2.5 * dist))
            at += period * rng.uniform(0.97, 1.03)
    t = np.arange(n) / SR
    chorus = np.array([noise(n, lambda f: bump(f, 6300, 0.06, 30) * band(f, 5000, 8000, 4)) for _ in range(2)])
    chorus *= 0.55 + 0.45 * np.sin(2 * np.pi * loop_tone(42, D) * t) ** 2
    breeze = np.array([noise(n, lambda f: band(f, 80, 1500, 2) * tilt(f, -4)) for _ in range(2)]) * (0.5 + 0.5 * np.tanh(wobble(n, 0.05, 1.3)))
    owl = np.zeros((2, n))
    for at in (rng.uniform(5, 12), rng.uniform(28, 36)):  # a far-off owl, twice a loop
        notes = []
        for dur, g in ((0.5, 0.6), (0.6, 0.0), (0.26, 1.0), (0.1, 0.0), (0.26, 0.9), (0.1, 0.0), (0.34, 0.8)):
            m = int(dur * SR)
            if g == 0:
                notes.append(np.zeros(m))
                continue
            ph = sweep(385, 350, dur)
            e = np.sin(np.pi * np.arange(m) / m) ** 1.2
            notes.append(g * e * (np.sin(ph) + 0.28 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph)) + 0.05 * g * e * white(m))
        place_st(owl, lowpassed(np.concatenate(notes), 1800), at * SR, 0.55)
    st = mix((1.0, crickets), (0.35, chorus), (0.5, breeze), (0.35, owl))
    return reverb(st, 1.4, 0.3, damp=5000)


BOWL_RATIOS = [1.0, 2.76, 5.16, 8.2, 11.85]
BOWL_DECAY = [22.0, 12.0, 7.0, 4.5, 3.0]
BOWL_SPLIT = [1.1, 2.4, 3.6, 4.9, 6.1]  # each mode is a close pair, which makes a bowl "beat" as it rings


def bowl_strike(f0, seconds, velocity=1.0, mallet=0.7):
    """A struck singing bowl: modal synthesis with beating mode pairs and a soft felt-mallet onset."""
    m = int(seconds * SR)
    t = np.arange(m) / SR
    sig = np.zeros(m)
    for i, (r, d, split) in enumerate(zip(BOWL_RATIOS, BOWL_DECAY, BOWL_SPLIT)):
        amp = velocity * (1.0, 0.55, 0.35, 0.2, 0.1)[i] * (mallet + (1 - mallet) * (i < 2))
        decay = d * (220 / f0) ** 0.4
        f = f0 * r
        sig += amp * (np.sin(2 * np.pi * (f - split / 2) * t + rng.uniform(0, 6)) + 0.8 * np.sin(2 * np.pi * (f + split / 2) * t + rng.uniform(0, 6))) * np.exp(-t / decay)
    onset = white(int(0.01 * SR)) * np.exp(-np.arange(int(0.01 * SR)) / (0.0015 * SR))
    sig[: len(onset)] += 0.25 * velocity * lowpassed(onset, 2500)[: len(onset)]
    return sig * (1 - np.exp(-t / 0.002))


def bowls(D=64.0):
    n = int(D * SR)
    t = np.arange(n) / SR
    st = np.zeros((2, n))
    for at, f0, vel, pan in ((0.4, 130.81, 1.0, -0.3), (13.5, 174.61, 0.7, 0.35), (26.0, 220.0, 0.8, 0.1), (40.5, 130.81, 0.6, -0.4), (51.0, 174.61, 0.85, 0.3)):
        place_st(st, bowl_strike(f0, 30, vel), at * SR, pan)
    hum = np.zeros(n)  # one bowl being rubbed very softly the whole time
    swell = 0.6 + 0.4 * np.tanh(wobble(n, 0.04, 1.3))
    for r, a in ((1.0, 1.0), (2.76, 0.35)):
        f = loop_tone(174.61 * r, D)
        hum += a * (np.sin(2 * np.pi * f * t) + 0.8 * np.sin(2 * np.pi * loop_tone(174.61 * r + 1.1, D) * t))
    st[0] += 0.035 * hum * swell
    st[1] += 0.035 * hum * swell
    return reverb(st, 4.5, 0.4, damp=3500)


def soften_peaks(x, crest_db):
    """Gently rounds off peaks more than crest_db above the average level, so a sound with sharp crackles or drops
    can sit at the same loudness as the others without clipping. Sample by sample, so loops stay seamless."""
    rms = np.sqrt(np.mean(x**2))
    top = rms * 10 ** (crest_db / 20)
    knee = top * 0.5
    over = np.abs(x) > knee
    y = x.copy()
    y[over] = np.sign(x[over]) * (knee + (top - knee) * np.tanh((np.abs(x[over]) - knee) / (top - knee)))
    return y


CREST = {'rain': 15.0, 'fire': 14.0}

AMBIENT = {
    'pad': (drift, 48.0), 'rain': (rain, 40.0), 'waves': (waves, 60.0), 'forest': (forest, 60.0),
    'stream': (stream, 40.0), 'fire': (fireplace, 40.0), 'night': (night, 48.0), 'bowls': (bowls, 64.0),
}


# ---------------------------------------------------------------- short sounds
def bar_note(f0, length, ratios=(1.0, 3.93, 9.2), levels=(1.0, 0.25, 0.06), decays=(1.4, 0.35, 0.08), click=0.15):
    """A tuned bar struck with a soft mallet (vibraphone/marimba family)."""
    m = int(length * SR)
    t = np.arange(m) / SR
    sig = sum(a * np.sin(2 * np.pi * f0 * r * t) * np.exp(-t / d) for r, a, d in zip(ratios, levels, decays))
    sig += click * lowpassed(white(m) * np.exp(-t / 0.0008), 4000)[:m]
    return sig * (1 - np.exp(-t / 0.0015))


def with_room(x, seconds=0.9, wet=0.18):
    st = reverb(np.array([np.concatenate([x, np.zeros(int(seconds * SR))])] * 2), seconds, wet, circular=False)
    return st.mean(0)


def ui_chime():
    out = np.zeros(int(3.2 * SR))
    place(out, bar_note(659.25, 2.6), 0)
    place(out, bar_note(880.0, 2.9) * 0.9, 0.22 * SR)
    return with_room(out, 1.2, 0.25)


def ui_tick():
    return with_room(bar_note(1046.5, 0.45, decays=(0.22, 0.06, 0.02), click=0.25) + 0.25 * np.pad(bar_note(2093, 0.3, decays=(0.08, 0.03, 0.01)), (0, int(0.15 * SR))), 0.5, 0.12)


def ui_notify():
    out = np.zeros(int(2.4 * SR))
    for i, f in enumerate((523.25, 659.25, 783.99)):  # a kalimba-like rising figure
        note = bar_note(f, 2.0 if i == 2 else 1.0, ratios=(1.0, 6.27), levels=(1.0, 0.18), decays=(0.9 if i == 2 else 0.45, 0.12), click=0.2)
        place(out, note * (0.8 + 0.1 * i), i * 0.13 * SR)
    return with_room(out, 1.0, 0.2)


def ui_bowl():
    return with_room(bowl_strike(196.0, 10, 1.0), 3.0, 0.35)


def ui_breath(rising):
    m = int(1.6 * SR)
    t = np.arange(m) / SR
    x = t / t[-1]
    centre = 350 * (4 ** (x if rising else 1 - x))
    air = white(m)
    # A moving band of soft air: filter short overlapping chunks.
    out = np.zeros(m)
    hop = 2048
    for s in range(0, m, hop // 2):
        chunk = air[s: s + hop]
        if len(chunk) < 16:
            break
        c = centre[min(s + hop // 2, m - 1)]
        shaped = short_shaped(chunk * np.hanning(len(chunk)), lambda f: bump(f, c, 0.5, 18) * band(f, 150, 5000, 2))
        place(out, shaped[: len(chunk)], s)
    env = np.sin(np.pi * x) ** 1.5
    tone_f = 392.0 if rising else 329.63
    tone = np.sin(2 * np.pi * tone_f * t) * np.sin(np.pi * x) ** 2
    return with_room(unit(out) * env * 0.5 + 0.35 * tone, 1.0, 0.25)


UI = {'chime': ui_chime, 'tick': ui_tick, 'notify': ui_notify, 'bowl': ui_bowl,
      'breath-in': lambda: ui_breath(True), 'breath-out': lambda: ui_breath(False)}


# ---------------------------------------------------------------- files
def write_wav(path, x):
    x = np.atleast_2d(x)
    data = (np.clip(x, -1, 1).T * 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[0])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def loudness(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1])


def encode(wav, mp3, bitrate):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', bitrate, mp3], check=True)


def spectrogram(x, path, seconds=20):
    from PIL import Image

    mono = np.atleast_2d(x).mean(0)[: int(seconds * SR)]
    size, hop = 2048, 512
    frames = np.array([mono[i: i + size] * np.hanning(size) for i in range(0, len(mono) - size, hop)])
    mag = 20 * np.log10(np.abs(np.fft.rfft(frames, axis=1)) + 1e-9)
    mag = mag[:, : int(12000 / (SR / size))].T[::-1]
    mag = np.clip((mag - (mag.max() - 80)) / 80, 0, 1)
    Image.fromarray((mag * 255).astype(np.uint8)).resize((1200, 400)).save(path)


def main():
    args = sys.argv[1:]
    spec_dir = None
    if '--spectrograms' in args:
        spec_dir = args[args.index('--spectrograms') + 1]
        args = [a for a in args if a not in ('--spectrograms', spec_dir)]
        os.makedirs(spec_dir, exist_ok=True)
    wanted = set(args)
    os.makedirs(WORK, exist_ok=True)
    os.makedirs(os.path.join(OUT, 'ui'), exist_ok=True)
    manifest = json.load(open(MANIFEST)) if os.path.exists(MANIFEST) else {'tail': TAIL, 'ambient': {}, 'ui': {}}
    manifest['tail'] = TAIL

    for key, (build, D) in AMBIENT.items():
        if wanted and key not in wanted:
            continue
        x = build(D)
        x = soften_peaks(x, CREST.get(key, 20.0))
        x = np.concatenate([x, x[:, : int(TAIL * SR)]], axis=1)  # loop + its opening again, for the crossfade
        wav = os.path.join(WORK, f'{key}.wav')
        write_wav(wav, x / (np.max(np.abs(x)) + 1e-9) * 0.5)
        gain = 10 ** ((AMBIENT_LUFS - loudness(wav)) / 20) * 0.5 / (np.max(np.abs(x)) + 1e-9)
        x = x * gain
        if np.max(np.abs(x)) > 0.94:
            x *= 0.94 / np.max(np.abs(x))
        write_wav(wav, x)
        encode(wav, os.path.join(OUT, f'{key}.mp3'), '96k')
        manifest['ambient'][key] = {'file': f'/sounds/{key}.mp3', 'loop': D}
        if spec_dir:
            spectrogram(x, os.path.join(spec_dir, f'{key}.png'))
        print(f'{key:7} {D:.0f}s loop  {loudness(wav):.1f} LUFS  peak {np.max(np.abs(x)):.2f}')

    for key, build in UI.items():
        if wanted and key not in wanted:
            continue
        x = build()
        x = x / np.max(np.abs(x)) * 0.7
        fade = int(0.05 * SR)
        x[-fade:] *= np.linspace(1, 0, fade)
        wav = os.path.join(WORK, f'ui-{key}.wav')
        write_wav(wav, x)
        encode(wav, os.path.join(OUT, 'ui', f'{key}.mp3'), '96k')
        manifest['ui'][key] = f'/sounds/ui/{key}.mp3'
        print(f'ui/{key:10} {len(x) / SR:.1f}s')

    with open(MANIFEST, 'w', newline='\n') as f:
        json.dump(manifest, f, indent=2)
        f.write('\n')


if __name__ == '__main__':
    main()
