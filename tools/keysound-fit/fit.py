"""Fit preset Phím cơ của Keytune theo một sound pack Mechvibes (wav, single).
Mô phỏng đúng các nguồn âm của keyVoices() trong frontend/src/modes/keys/key-synth.js: noise qua bandpass RBJ (như BiquadFilter của WebAudio)
với đường bao attack tuyến tính + tắt mũ, và các sine tắt dần. Độ to từng thành phần tìm bằng NNLS
trên phổ năng lượng theo 1/6 quãng tám (trung bình nhiều lần gõ), tách 2 cửa sổ thời gian (0–4 ms, 4–40 ms)
để giữ cả độ "tách" đầu tiếng lẫn phần thân.
Dùng: python fit.py <thư mục pack>  → in JSON preset.
"""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter, find_peaks
from scipy.optimize import nnls

pack = sys.argv[1]
cfg = json.load(open(f"{pack}/config.json", encoding="utf-8"))
sr, x = wavfile.read(f"{pack}/{cfg['audio_file']}")
x = x.astype(np.float64)
if x.ndim > 1: x = x.mean(axis=1)
if np.abs(x).max() > 2: x /= 32768
LETTERS = {f"Key{c}" for c in "QWERTYUIOPASDFGHJKLZXCVBNM"}
press, rel = [], []
for k, d in cfg["definitions"].items():
    if k not in LETTERS: continue
    for v in [d] + d.get("variants", []):
        press.append(v["timing"][0])
        if len(v["timing"]) > 1: rel.append(v["timing"][1])

L = int(0.06 * sr)
def seg(ms):
    a, b = int(ms[0] * sr / 1000), int(ms[1] * sr / 1000)
    s = x[a:b]; on = int(np.argmax(np.abs(s) > 0.1 * np.abs(s).max()))
    on = max(0, on - int(0.0005 * sr))
    s = s[on:on + L]; return np.pad(s, (0, L - len(s)))

# dải 1/6 quãng tám 100 Hz – 16 kHz
edges = 100 * 2 ** (np.arange(0, np.log2(16000 / 100) + 1e-9, 1 / 6))
N = 8192; freqs = np.fft.rfftfreq(N, 1 / sr)
W1, W2 = (0, int(0.004 * sr)), (int(0.004 * sr), int(0.04 * sr))
def profile(s):
    out = []
    for a, b in (W1, W2):
        S = np.abs(np.fft.rfft(s[a:b], N)) ** 2
        out.append([S[(freqs >= lo) & (freqs < hi)].sum() for lo, hi in zip(edges[:-1], edges[1:])])
    return np.concatenate(out)

def rbj_bandpass(f0, q):
    w = 2 * np.pi * f0 / sr; al = np.sin(w) / (2 * q)
    b = np.array([al, 0, -al]); a = np.array([1 + al, -2 * np.cos(w), 1 - al]); return b / a[0], a / a[0]
def env(peak, att, tau):
    t = np.arange(L) / sr
    return np.where(t < att, peak * t / att, peak * np.exp(-(t - att) / tau))
rng = np.random.default_rng(1)
def burst(hz, q, tau, att=0.0003, reps=12):
    b, a = rbj_bandpass(hz, q)
    return [lfilter(b, a, rng.uniform(-1, 1, L)) * env(1, att, tau) for _ in range(reps)]
def tone(hz, tau, att=0.0004):
    t = np.arange(L) / sr; return np.sin(2 * np.pi * hz * t) * env(1, att, tau)

def modes_from(segs, n=5):
    P = np.mean([np.abs(np.fft.rfft(s[int(0.002*sr):int(0.04*sr)] * np.hanning(int(0.038*sr)), N)) ** 2 for s in segs], axis=0)
    dB = 10 * np.log10(P + 1e-20); band = (freqs > 100) & (freqs < 9000)
    pk, _ = find_peaks(np.where(band, dB, -300), prominence=3, distance=int(150 / (sr / N)))
    return sorted(freqs[p] for p in sorted(pk, key=lambda p: -dB[p])[:n])

def decay(segs, hz):
    from scipy.signal import butter, sosfiltfilt
    sos = butter(2, [hz / 1.1, hz * 1.1], btype="band", fs=sr, output="sos")
    taus = []
    for s in segs:
        e = np.abs(sosfiltfilt(sos, s)); hop = int(0.001 * sr)
        e = np.array([e[i:i + hop].max() for i in range(0, L - hop, hop)])
        i0 = int(np.argmax(e)); tail = e[i0:i0 + 40]; ok = tail > tail[0] * 0.05
        n = len(ok) if ok.all() else int(np.argmin(ok))
        if n >= 4:
            sl = np.polyfit(np.arange(n) / 1000, np.log(tail[:n] + 1e-12), 1)[0]
            if sl < 0: taus.append(-1 / sl)
    return float(np.clip(np.median(taus), 0.0015, 0.04)) if taus else 0.005

def fit(segs, label):
    target = np.mean([profile(s) for s in segs], axis=0)
    peak_target = np.median([np.abs(s).max() for s in segs])
    comps, names, sigs = [], [], []
    # ứng viên cú va: noise bandpass ở nhiều tần số / Q
    for hz in (150, 300, 500, 800, 1200, 1800, 2500, 3500, 5000, 7000):
        for q, tau in ((0.8, 0.002), (2.0, 0.004), (1.2, 0.012), (1.2, 0.025)):
            bs = burst(hz, q, tau)
            comps.append(np.mean([profile(b) for b in bs], axis=0)); names.append(("hit", hz, q, tau)); sigs.append(bs)
    for hz in modes_from(segs):
        tau = decay(segs, hz); s = tone(hz, tau)
        comps.append(profile(s)); names.append(("mode", round(hz), None, round(tau, 4))); sigs.append([s])
    A = np.array(comps).T
    w = 1 / (target + target.max() * 1e-4)          # khớp theo tỉ lệ (gần với dB), tránh dải to lấn át
    coef, _ = nnls(A * w[:, None], target * w)
    amps = np.sqrt(coef)
    # dựng lại để so peak
    rec = sum(a * sg[0] for a, sg in zip(amps, sigs) if a > 0)
    scale = peak_target / np.abs(rec).max()
    used = [(n, a * scale) for n, a in zip(names, amps) if a * scale > 0.01]
    fitp = profile(rec); err = np.median(np.abs(10 * np.log10((fitp + 1e-12) / (target + 1e-12))))
    print(f"--- {label}: sai lệch phổ trung vị {err:.1f} dB, peak đích {20*np.log10(peak_target):.1f} dBFS")
    return used, peak_target

def js(used):
    h = [f"{{ hz: {n[1]}, q: {n[2]}, peak: {a:.3g}, tau: {n[3]} }}" for n, a in used if n[0] == "hit"]
    m = [f"[{n[1]}, {n[3]}, {a:.3g}]" for n, a in used if n[0] == "mode"]
    return "[" + ", ".join(h) + "]", "[" + ", ".join(m) + "]"
print(cfg["name"])
up, pp = fit([seg(t) for t in press], "NHẤN")
ur, rp = fit([seg(t) for t in rel], "NHẢ")
h, m = js(up); uh, um = js(ur)
print(f"hit: {h},\ndown: {m},\nup: {{ hit: {uh}, modes: {um} }}")
