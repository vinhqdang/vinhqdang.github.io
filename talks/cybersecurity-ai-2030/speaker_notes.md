# Speaker notes: AI for Cybersecurity in 2026, Towards 2030 (executive briefing)

Audience: a senior executive and a few managers. 30 minutes: about 25 minutes of talk (budget below), 5 minutes of discussion. Appendix pages are not presented; use them to answer technical questions.
Figures are as of 1 December 2026. Vendor-reported numbers are called out as such on the slides; say so aloud.

| # | Slide | Min |
|---|-------|-----|
| 1 | Title | 0 |
| 2 | The bottom line | 2.0 |
| 3 | Attackers move at machine speed | 2.0 |
| 4 | Where AI pays off today | 1.5 |
| 5 | Self-evolving defence is a loop | 2.0 |
| 6 | Static detectors lose accuracy | 1.5 |
| 7 | Tested, approved, reversible, logged | 1.5 |
| 8 | Audit by a team of agents plus a checker | 2.0 |
| 9 | Field results | 2.0 |
| 10 | Risks and matching controls | 2.0 |
| 11 | Tencent example | 1.5 |
| 12 | Standards and regulators | 1.0 |
| 13 | Roadmap to 2030 | 1.5 |
| 14 | 90-day pilot and KPIs | 2.0 |
| 15 | Why this advice is credible | 1.0 |
| 16 | Decisions and next steps | 1.5 |
| | **Total talk** | **25.0** |
| | Discussion | 5.0 |

## 1. Title
Message: this is a briefing for decisions, not a research talk.
- Thank the audience; say you will cover two focus topics: self-evolving security and multi-agent security auditing.
- Say there are three messages and one decision, then go to slide 2.

## 2. The bottom line (2.0 min)
Message: defend at machine speed, with every AI step checked, and prove it on one workflow first.
- Attackers are faster, so manual-only defence will fall behind.
- AI works when each step is checked, reversible and logged; that is the whole advice in one line.
- The decision asked for today: approve a 90-day pilot on one workflow.

## 3. Attackers now move at machine speed (2.0 min)
Message: the speed gap is measured, not hypothetical.
- 29 minutes: average time for an eCrime intruder to spread after first access in 2025 (CrowdStrike, vendor-reported).
- 5 days: median time from a flaw going public to the CISA known-exploited list (Rapid7, vendor-reported).
- One AI model turned 157 of 898 real flaws into working exploits within a two-hour limit each (Berkeley RDI, ExploitGym; a known crash was given, so this is exploitation, not discovery).

## 3b. Response firms are at capacity after a surge in October breaches (1.5 min)
Message: the pressure on defenders is real, and people alone will not absorb it.
- A Reuters survey of 16 response, technology and insurance firms (30 Nov 2026): most saw breaches rise in October, many by 30 to 100 percent; Sygnia saw three times, Cisco more than double its 2026 average.
- The UK prime minister told a parliamentary committee that an attack on the welfare department was enabled by AI tools (TechCrunch, 30 Nov).
- Be balanced: the survey did not measure AI involvement; Rapid7 saw severe incidents level, and Sophos and Huntress saw flat counts.
Cut 1.5 minutes from slide 3, 4 or 9 to keep the total at 25 minutes.

## 4. AI already pays off in helping analysts, not yet in acting alone (1.5 min)
Message: use AI where a person still decides; pilot the middle; do not yet let it act alone.
- Works today: alert summaries and code review help.
- Pilot with gates: alert triage with a checker, patch drafts that people review.
- Not yet: autonomous containment and self-restoring systems. These are the speaker's ratings from the evidence in the deck.

## 5. Self-evolving defence learns from incidents, with people in charge (2.0 min)
Message: self-evolving means a supervised loop, not a system that rewrites itself unseen.
- Walk the five steps: observe, learn (AI drafts a rule or playbook), test on past data, a person approves, deploy and watch.
- The same loop applies to detection rules, response playbooks and patching.
- Nothing reaches production without passing the test and approval steps.

## 6. Static detectors lose accuracy, so defence must keep learning (1.5 min)
Message: standing still is a risk; learning is only safe behind gates.
- Threats drift, so a detector that is never updated degrades (the chart is a teaching illustration, not data).
- Evidence: the TESSERACT malware study (259,230 Android apps over five years) reports up to 50% lower performance in practice when evaluation is biased.
- Business reading: more missed attacks and more analyst re-tuning if nothing learns.

## 7. Every automatic change must be tested, approved, reversible and logged (1.5 min)
Message: four controls make self-evolving security safe enough to run.
- Test on past data, a named person approves, one step to the last good version, a record of who changed what and when.
- Real run from our own test code: the gate blocked a rule that looked good (recall 0.75) because it produced 29.9 false alarms per 10,000 events against a limit of 25. Synthetic data; the code is in the appendix.
- For 2026 the sensible target is human approval, with automatic changes only for narrow, low-risk cases.

## 8. AI security audits work when a separate checker verifies every finding (2.0 min)
Message: a team of agents is useful only if something independent re-tests what it claims.
- A planner splits the job; workers (static analysis, fuzzing, configuration review) gather evidence inside a sandbox.
- A checker re-tests from the evidence alone; unproven findings go back; a person approves what leaves.
- Design is the speaker's own, generalising validator designs from XBOW, Microsoft Project Ire and AIDA.

## 9. Field results are strong; the bottleneck moves to people who fix flaws (2.0 min)
Message: results are real, but fixing capacity limits the benefit.
- DARPA AIxCC finals: 86% of planted flaws found, 68% of those patched. Glasswing: 90.6% of 1,752 assessed AI-reported flaws were real (vendor-reported).
- SOC triage preprint: with a checker (proposer, challenger, judge) 3.1% of attack alerts were missed, versus 40% or more for single agents; one scenario, preprint.
- A serious flaw takes about two weeks to patch, so plan fixing capacity before discovery capacity.

## 10. Agent risks are manageable when each risk has a matching control (2.0 min)
Message: every agent risk has a concrete, testable control.
- Hostile text can mislead an agent: give an agent that reads untrusted content no write access and no way to send data out (Meta's Rule of Two).
- Sandbox, independent checker and budget caps cover harmful code, wrong or duplicate findings, and cost.
- NIST red-teaming: all 13 frontier models were successfully attacked at least once, so assume some attempts succeed.

## 11. Tencent shows the same pattern: agents hunt bugs, experts verify (1.5 min)
Message: an outside example confirms the pattern of agents plus human judgment.
- Tencent Zhuque Lab reports 33 zero-day flaws found in April 2026 (self-reported); experts chose targets and verified findings before reporting upstream.
- The lab's lesson: finding bugs is getting cheap; target choice, harness design and verified delivery differentiate.
- The lab also released an open-source AI red-teaming platform (A.I.G).

## 12. Standards and regulators now address AI agents directly (1.0 min)
Message: the rules are arriving; building the controls now avoids rework.
- Dec 2025: OWASP Top 10 for Agentic Applications and the NIST Cyber AI Profile (draft); 1 May 2026: CISA and partners' guidance on agentic AI.
- EU AI Act high-risk duties are reported to apply from 2 December 2027 and 2 August 2028 (Digital Omnibus); confirm with counsel.
- Our controls map to the OWASP list (appendix).

## 13. Expect autonomy to grow in steps through 2030 (1.5 min)
Message: autonomy should be earned in steps, not switched on.
- 2026: people approve every change; 2027: automatic for a few low-risk tasks; 2028: automatic by default for low-risk work; 2029 to 2030: broad autonomy only where evidence supports it.
- Rule for moving up a step: results hold for a full quarter and rollback has been rehearsed.
- These are planning assumptions, not forecasts.

## 14. A 90-day pilot on one workflow (2.0 min)
Message: a small, measured pilot answers the value question with your own data.
- Days 1 to 30: baseline, sandbox, test set. Days 31 to 60: shadow run beside analysts. Days 61 to 90: review, decide, scale.
- Four numbers: time to detect and contain down; attacks missed in audited samples near zero; confirmed findings up and cost each down; few AI changes rolled back.
- Baseline every number before starting; pair each speed metric with a quality metric.

## 15. Why this advice is credible (1.0 min)
Message: the advice rests on published work in these exact areas.
- Drift-aware detection (ST-Fedxids), calibrated confidence (uncertainty measures; conformal methods for botnets).
- Security of LLM deployments (CAPS) and robust, privacy-preserving shared learning (FORTRESS-FL).
- Keep it brief; do not read the titles.

## 16. Decisions and next steps (1.5 min)
Message: three decisions start the pilot.
- Name one workflow and an owner; set which changes need approval; assign a small team and budget.
- Next step: a scoping session with the security team, then the day-30 review.
- Move to discussion (5 minutes). Likely technical questions are covered by the appendix: learning-loop architecture, approval matrix, real code run, planner-worker-checker architecture, failure modes, OWASP mapping, sources.
