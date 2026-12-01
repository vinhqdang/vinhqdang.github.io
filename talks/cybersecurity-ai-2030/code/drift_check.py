import numpy as np
def psi(ref, cur, bins=10, eps=1e-6):
    q = np.quantile(ref, np.linspace(0, 1, bins + 1))
    q[0], q[-1] = -np.inf, np.inf
    r = np.histogram(ref, q)[0] / len(ref) + eps
    c = np.histogram(cur, q)[0] / len(cur) + eps
    return float(np.sum((c - r) * np.log(c / r)))
rng = np.random.default_rng(7)
ref = rng.normal(0.0, 1.0, 20000)       # scores at deployment
weeks = {"w01": rng.normal(0.0, 1.0, 5000),
         "w06": rng.normal(0.2, 1.1, 5000),
         "w12": rng.normal(0.8, 1.3, 5000)}  # new traffic mix
for w, cur in weeks.items():
    p = psi(ref, cur)
    s = "ok" if p < 0.10 else "watch" if p < 0.25 else "DRIFT"
    print(f"{w}  PSI={p:5.3f}  {s}")
    if s == "DRIFT":
        print("      -> open retrain ticket (no in-place update)")
