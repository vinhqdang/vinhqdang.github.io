#!/usr/bin/env python3
"""Assemble the 30-minute version (main-30min.tex) from the full deck's frames."""
import pathlib, re
ROOT = pathlib.Path(__file__).resolve().parent
full = (ROOT / "main.tex").read_text()
header = full[: full.index("\\begin{document}")]
frames = []
for part in ("p1", "p2", "p3", "p4"):
    text = (ROOT / "parts" / f"{part}.tex").read_text()
    i = 0
    while True:
        a = text.find("\\begin{frame}", i)
        if a < 0:
            break
        b = text.index("\\end{frame}", a) + len("\\end{frame}")
        frames.append(text[a:b])
        i = b

KEYS = [
    "An AI-orchestrated intrusion", "The agent attack surface", "Where AI helps today",
    "Self-evolving security: three loops", "Reference architecture: the learning loop", "Why static detectors decay",
    "Drift monitoring you can run", "The promotion gate in code", "Poisoning and runaway change", "Human approval gates",
    "Reference architecture: planner", "Roles and contracts", "Code audit workflow", "Least privilege",
    "Prompt injection when", "Evaluation: a ladder", "Failure modes of audit agents",
    "Tencent Zhuque Lab: A.I.G", "OWASP Agentic Top 10", "2026 versus 2027", "Start Monday",
    "Where this comes from", "Five things to take away", "Discussion",
]
BACKUP = ["Sources (1/2", "Sources (2/2"]

def pick(key):
    hits = [f for f in frames if re.match(r"\\begin\{frame\}(\[[^\]]*\])?\{" + re.escape(key), f)]
    assert len(hits) == 1, (key, len(hits))
    return hits[0]

AGENDA = r"""\begin{frame}{Agenda}
\begin{sfig}[0.42]
\begin{tikzpicture}[x=1mm,y=1mm]
  \def\u{4.4}
  \fill[tdRed!80]    (0,0) rectangle (3*\u,10);
  \fill[tdBlue]      (3*\u,0) rectangle (12*\u,10);
  \fill[tdPurple]    (12*\u,0) rectangle (21*\u,10);
  \fill[tdGreen!85]  (21*\u,0) rectangle (23*\u,10);
  \fill[tdInk]       (23*\u,0) rectangle (27*\u,10);
  \fill[tdMuted!40]  (27*\u,0) rectangle (30*\u,10);
  \node[font=\scriptsize\bfseries,white] at (1.5*\u,5) {3};
  \node[font=\scriptsize\bfseries,white] at (7.5*\u,5) {9 min};
  \node[font=\scriptsize\bfseries,white] at (16.5*\u,5) {9 min};
  \node[font=\scriptsize\bfseries,white] at (22*\u,5) {2};
  \node[font=\scriptsize\bfseries,white] at (25*\u,5) {4};
  \node[font=\tiny,text=tdRed!80!black,align=center] at (1.5*\u,-5) {Threats,\\AI today};
  \node[font=\scriptsize\bfseries,text=tdBlue,align=center] at (7.5*\u,-5) {Focus 1: self-evolving\\security systems};
  \node[font=\scriptsize\bfseries,text=tdPurple,align=center] at (16.5*\u,-5) {Focus 2: multi-agent\\security auditing};
  \node[font=\tiny,text=tdGreen!70!black,align=center] at (22*\u,-12) {Tencent};
  \node[font=\tiny,text=tdInk,align=center] at (25*\u,-5) {Roadmap\\and pilot};
  \node[font=\tiny,text=tdMuted,align=center] at (28.5*\u,-12) {Q\&A};
\end{tikzpicture}
\end{sfig}
\vspace{2mm}
\begin{columns}[T]
\begin{column}{0.31\textwidth}
\begin{tikzpicture}\node[card=tdBlue,text width=40mm,minimum height=17mm]{{\bfseries Architectures}\\ reference designs you can sketch on a whiteboard and review};\end{tikzpicture}
\end{column}
\begin{column}{0.31\textwidth}
\begin{tikzpicture}\node[card=tdGreen,text width=40mm,minimum height=17mm]{{\bfseries Controls and metrics}\\ guardrails, gates, KPIs and the failure modes behind them};\end{tikzpicture}
\end{column}
\begin{column}{0.31\textwidth}
\begin{tikzpicture}\node[card=tdPurple,text width=40mm,minimum height=17mm]{{\bfseries A pilot plan}\\ what to build, buy or defer, and how to start in 90 days};\end{tikzpicture}
\end{column}
\end{columns}
\fsrc{All figures from outside work carry a source line on the slide; illustrative graphics and snapshots are marked, with dates where relevant (as of 1 December 2026).}
\end{frame}"""

body = ["\\begin{frame}[plain]\\titlepage\\end{frame}", AGENDA] + [pick(k) for k in KEYS]
body += ["\\appendix"] + [pick(k) for k in BACKUP]
(ROOT / "main-30min.tex").write_text(header + "\\begin{document}\n" + "\n\n".join(body) + "\n\n\\end{document}\n")
print(len(KEYS) + 2, "talk slides +", len(BACKUP), "backup")
