"""Score an audit-agent run against labelled findings (synthetic)."""
import json
# (id, passed verifier, cost in USD, ground truth)
F = [("F1", 1, 0.9, "tp"), ("F2", 1, 0.4, "tp"), ("F3", 0, 0.3, "fp"),
     ("F4", 1, 1.1, "dup"), ("F5", 1, 2.4, "tp"), ("F6", 0, 0.2, "fp")]
KNOWN = 5                    # real vulnerabilities in the target
rep = [f for f in F if f[1]]
tp = sum(f[3] == "tp" for f in rep)
dup = sum(f[3] == "dup" for f in rep)
cost = sum(f[2] for f in F)
print(json.dumps({
  "reported": len(rep), "true_pos": tp, "duplicates": dup,
  "precision": round(tp / len(rep), 2),
  "recall": round(tp / KNOWN, 2),
  "usd_per_true_pos": round(cost / tp, 2),
  "dropped": len(F) - len(rep)}, indent=1))
