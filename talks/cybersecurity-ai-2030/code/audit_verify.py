"""Scanner -> verifier pipeline on a toy app. Needs: pip install semgrep pyyaml"""
import json, subprocess, sys, os
TARGET = "vuln_app.py"
GOLDEN = {6: "sql-injection", 9: "command-injection",
          12: "unsafe-deserialization", 15: "weak-hash"}   # planted bugs
# PoC per rule family: runs in a child process, empty env, 5 s timeout
POC = {
 "subprocess-shell-true": ("import sys;sys.path.insert(0,'.');import vuln_app;vuln_app.ping('127.0.0.1 -c0; echo CANARY')", "CANARY"),
 "avoid-pyyaml-load": ("import sys;sys.path.insert(0,'.');import vuln_app;vuln_app.load_cfg('!!python/object/apply:builtins.print [CANARY]')", "CANARY"),
}
def scan():
    out = subprocess.run(["semgrep", "scan", "--config", "p/python", "--metrics=off",
                          "--json", "-q", TARGET], capture_output=True, text=True).stdout
    return [(r["start"]["line"], r["check_id"].split(".")[-1]) for r in json.loads(out)["results"]]
def verify(rule):
    if rule not in POC: return "NO-POC"
    code, marker = POC[rule]
    try:
        p = subprocess.run([sys.executable, "-I", "-c", code], capture_output=True, text=True,
                           timeout=5, env={}, cwd=os.getcwd())
    except subprocess.TimeoutExpired:
        return "TIMEOUT"
    return "CONFIRMED" if marker in p.stdout else "NOT-REPRODUCED"
found = scan()
print(f"{'line':>4}  {"rule":<28} verifier        decision")
accepted = []
for line, rule in found:
    v = verify(rule)
    d = "ACCEPT" if v == "CONFIRMED" else "HUMAN REVIEW"
    if v == "CONFIRMED": accepted.append(line)
    print(f"{line:>4}  {rule:<28} {v:<15} {d}")
hit = {l for l, _ in found} & GOLDEN.keys()
print(f"\nscanner recall vs golden set: {len(hit)}/{len(GOLDEN)}")
print(f"auto-accepted with PoC: {len(accepted)}; precision of accepted: {len([l for l in accepted if l in GOLDEN])}/{len(accepted)}")
print("missed:", {l: GOLDEN[l] for l in GOLDEN if l not in hit})
