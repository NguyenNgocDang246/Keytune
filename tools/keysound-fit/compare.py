"""So bản render preset (24 nhấn rồi 24 nhả, mỗi cú 0.25 s) với bản thu gốc."""
import json, sys
import numpy as np
from scipy.io import wavfile

def load(p):
    sr, x = wavfile.read(p); x = x.astype(np.float64) / 32768
    return sr, x.mean(axis=1) if x.ndim > 1 else x

sr = 48000; L = int(0.06 * sr); N = 8192
freqs = np.fft.rfftfreq(N, 1 / sr)
edges = 100 * 2 ** (np.arange(0, np.log2(16000 / 100) + 1e-9, 1 / 3))   # 1/3 quãng tám
def onset_cut(s):
    on = int(np.argmax(np.abs(s) > 0.1 * np.abs(s).max())); on = max(0, on - int(0.0005 * sr))
    s = s[on:on + L]; return np.pad(s, (0, L - len(s)))
def prof(segs):
    out = []
    for s in segs:
        S = np.abs(np.fft.rfft(s[:int(0.04 * sr)], N)) ** 2
        out.append([S[(freqs >= a) & (freqs < b)].sum() for a, b in zip(edges[:-1], edges[1:])])
    return 10 * np.log10(np.mean(out, axis=0) + 1e-12)
def dur(segs):
    r = []
    for s in segs:
        idx = np.where(np.abs(s) > np.abs(s).max() * 0.03)[0]; r.append(idx[-1] / sr * 1000)
    return np.median(r)
def peak(segs): return 20 * np.log10(np.median([np.abs(s).max() for s in segs]))

def sample_segs(pack, cfgfile):
    cfg = json.load(open(cfgfile, encoding="utf-8")); _, x = load(f"{pack}/{cfg['audio_file']}")
    L_ = {f"Key{c}" for c in "QWERTYUIOPASDFGHJKLZXCVBNM"}; P, R = [], []
    for k, d in cfg["definitions"].items():
        if k not in L_: continue
        for v in [d] + d.get("variants", []):
            t = v["timing"]
            P.append(onset_cut(x[int(t[0][0]*sr/1000):int(t[0][1]*sr/1000)]))
            if len(t) > 1: R.append(onset_cut(x[int(t[1][0]*sr/1000):int(t[1][1]*sr/1000)]))
    return P, R

pack, cfgfile, render = sys.argv[1:4]
P, R = sample_segs(pack, cfgfile)
_, y = load(render); step = int(0.25 * sr)
RP = [onset_cut(y[i*step:(i+1)*step]) for i in range(24)]
RR = [onset_cut(y[(24+i)*step:(25+i)*step]) for i in range(24)]
for lab, a, b in (("NHẤN", P, RP), ("NHẢ", R, RR)):
    pa, pb = prof(a), prof(b)
    # so hình dạng phổ: trừ chênh lệch tổng để chỉ so tỉ lệ giữa các dải
    diff = (pb - pb.max()) - (pa - pa.max()); m = pa - pa.max() > -30   # chỉ các dải có năng lượng đáng kể
    print(f"{lab}: peak thu {peak(a):.1f} / synth {peak(b):.1f} dBFS | dài {dur(a):.0f} / {dur(b):.0f} ms | "
          f"lệch phổ trung vị {np.median(np.abs(diff[m])):.1f} dB, tối đa {np.abs(diff[m]).max():.1f} dB")
print(f"nhả - nhấn: thu {peak(R)-peak(P):.1f} dB / synth {peak(RR)-peak(RP):.1f} dB")
if len(sys.argv) > 4:
    pa, pb = prof(P), prof(RP)
    for f, a_, b_ in zip(edges[:-1], pa - pa.max(), pb - pb.max()):
        if a_ > -30: print(f"  {f:6.0f} Hz  thu {a_:6.1f}  synth {b_:6.1f}  lệch {b_-a_:+5.1f}")
