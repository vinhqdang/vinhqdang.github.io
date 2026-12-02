#!/usr/bin/env python3
"""Assemble parts-exec/appendix.tex: backup slides reused verbatim from the technical deck."""
import pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent
frames = []
for part in ("p1", "p2", "p3", "p4"):
    text = (ROOT / "parts" / f"{part}.tex").read_text()
    i = 0
    while True:
        a = text.find("\\begin{frame}", i)
        if a < 0:
            break
        b = text.index("\\end{frame}", a) + len("\\end{frame}")
        frames.append(text[a:b]); i = b
KEYS = ["Reference architecture: the learning loop", "Human approval gates", "The promotion gate in code",
        "Reference architecture: planner", "Failure modes of audit agents", "OWASP Agentic Top 10", "Sources (1/2", "Sources (2/2"]
def pick(key):
    hits = [f for f in frames if re.match(r"\\begin\{frame\}(\[[^\]]*\])?\{" + re.escape(key), f)]
    assert len(hits) == 1, (key, len(hits))
    return re.sub(r"\n\\sx\{\d\}", "", hits[0])
divider = r"""\appendix
\setbeamerfont{frametitle}{size=\large,series=\bfseries}
\setbeamertemplate{footline}{\hfill\tiny\color{tdMuted}Appendix, not presented\hspace{1.6em}\insertframenumber\hspace{0.8em}\vspace{4pt}}
\begin{frame}[plain]
\vfill\centering
{\fontsize{26}{30}\selectfont\bfseries Appendix: for your technical team}\\[4mm]
{\XF\color{tdMuted}Architectures, controls, a real code run, sources.}
\vfill
\end{frame}"""
out = divider + "\n\n" + "\n\n".join(pick(k) for k in KEYS) + "\n"
(ROOT / "parts-exec" / "appendix.tex").write_text(out)
print(len(KEYS), "backup slides + divider")
