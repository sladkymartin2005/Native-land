"""Zvuky osad: ze skutečných nahrávek vystřihne klidné úseky, uhladí je a uloží do media/sounds a data/sounds.json.
   Nic se nevytváří uměle. Dřívější zvuky (syntetický vítr, praskání a vlny) připomínaly výbuchy, proto tady platí:
     - pryč jde hluboké dunění (horní propust), prudké nárazy se ztiší (hlídač špiček), nic nezačíná ani nekončí naráz,
     - smyčka se překrývá sama se sebou, takže není slyšet konec,
     - všechny nahrávky mají podobnou hlasitost.
   python3 build_sounds.py <složka se staženými nahrávkami a meta.json> [jméno …]      potřebuje numpy, scipy a ffmpeg
   Která nahrávka je která, kdo ji pořídil a pod jakou licencí, je v data/sounds.json (credits) a v aplikaci v „O datech a zdrojích“."""
import sys, os, json, subprocess, numpy as np
from scipy import signal
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); OUT = os.path.join(ROOT, 'media/sounds'); SR = 44100; PAD = .12
def read(path, ch=2):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout; return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(np.float64)
def band(x, lo, hi=None):
    x = signal.sosfiltfilt(signal.butter(4, lo, 'highpass', fs=SR, output='sos'), x, axis=0)
    return signal.sosfiltfilt(signal.butter(4, hi, 'lowpass', fs=SR, output='sos'), x, axis=0) if hi else x
def env(x, ms): n = max(1, int(SR * ms / 1000)); p = (x ** 2).mean(1); return np.sqrt(np.maximum(signal.fftconvolve(p, np.hanning(n) / np.hanning(n).sum(), 'same'), 1e-12))
def quiet(x, k):
    """hlídač špiček: co krátce vyčnívá víc než k-krát nad okolí, se plynule ztiší"""
    fast, slow = env(x, 12), env(x, 900); g = np.minimum(1, k * slow / fast); n = int(SR * .03); g = signal.fftconvolve(np.pad(g, n, mode='edge'), np.hanning(n) / np.hanning(n).sum(), 'same')[n:-n]; return x * g[:, None]
def level(x, db): return x * 10 ** (db / 20) / np.sqrt((x ** 2).mean())
def limit(x, peak=.7): a = np.abs(x).max(); return x if a < peak else np.tanh(x / peak * 1.0) * peak
def save(x, name, rate):
    os.makedirs(OUT, exist_ok=True); p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(x.shape[1]), '-ar', str(SR), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, os.path.join(OUT, name + '.mp3')], input=x.astype(np.float32).tobytes(), check=True); return os.path.getsize(os.path.join(OUT, name + '.mp3'))
def calmest(x, d):
    """nejklidnější úsek dané délky: nejmenší kolísání hlasitosti a nejmenší špičky"""
    e = env(x, 60)[::SR // 50]; n = int(d * 50); best, at = 1e9, 0
    for i in range(10, max(11, len(e) - n - 10), 10): w = e[i:i + n]; s = np.log(w).std() + .5 * np.log(w.max() / np.median(w)); best, at = (s, i) if s < best else (best, at)
    return at / 50
def loop(x, a, d, cross):
    """d sekund smyčky; konec se prolíná se začátkem a kolem je rezerva, aby přehrávač mohl navázat přesně"""
    n, c, i = int(d * SR), int(cross * SR), int(a * SR); y = x[i:i + n + c].copy(); t = np.linspace(0, np.pi / 2, c)[:, None]; y[:c] = y[:c] * np.sin(t) + y[n:n + c] * np.cos(t); y = y[:n]; p = int(PAD * SR); return np.concatenate([y[-p:], y, y[:p]])
