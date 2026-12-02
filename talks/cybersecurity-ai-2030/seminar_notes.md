# Seminar notes: AI for Cybersecurity in 2026 (technical seminar, 30 minutes)

Audience: technical leaders (CTO, heads of engineering and security). Goal: show what exists, how it works and what runs today in two topics. Plans and adoption are discussed offline. Time budget totals 30.0 minutes. Appendix slides (30 to 35) are not presented.

| # | Slide | Min |
|---|-------|-----|
| 1 | Title | 0.5 |
| 2 | Two topics, and a case study from Tencent Zhuque Lab | 0.5 |
| 3 | Response firms are at capacity after a surge in October breaches | 1.0 |
| 4 | A self-evolving system is a closed loop with a gate | 1.0 |
| 5 | Seven techniques make up the loop | 1.0 |
| 6 | Every stage has a maintained open-source component | 1.5 |
| 7 | Reference architecture (self-evolving) | 1.5 |
| 8 | Deploying it: SIEM and rule toolchain | 1.0 |
| 9 | Worked example: the gate rejects a draft | 1.5 |
| 10 | Five controls keep every change reversible | 1.0 |
| 11 | Evaluation: time split and drift | 1.0 |
| 12 | Our research: confidence, shared learning, low-label logs | 0.5 |
| 13 | Multi-agent auditing: split the job, verify each finding | 1.0 |
| 14 | Six techniques | 1.0 |
| 15 | Named components | 1.5 |
| 16 | Reference architecture (audit agents) | 1.0 |
| 17 | Deploying it: scanner and CRS | 1.0 |
| 18 | Worked example: verifier | 1.5 |
| 19 | Least privilege | 1.0 |
| 20 | Failure modes, each with a control | 1.0 |
| 21 | Evaluation: benchmarks and golden set | 1.0 |
| 22 | Our research: attack paths, explainable detection | 0.5 |
| 23 | Tencent Zhuque Lab publishes A.I.G | 1.0 |
| 24 | A.I.G architecture and mapping to the topics | 1.0 |
| 25 | Installing A.I.G | 1.0 |
| 26 | Blue Team Bot | 1.0 |
| 27 | What the lab reports, and the limits | 1.0 |
| 28 | Summary | 1.0 |
| 29 | Questions | 1.5 |
| | **Total** | **30.0** |

## Per-slide notes

**1. Title.** Message: two topics, both technical. Say who you are in one sentence; state that planning is offline.

**2. Agenda.** Message: two topics plus one real case.
- Topic 1 is defence that improves; topic 2 is agent teams that audit.
- For each: technique, architecture, components, install, real output, failure modes.
- Tencent's open-source work is the case that touches both.

**3. Surge.** Message: demand for response is above capacity now.
- Reuters survey of 16 firms (30 Nov 2026); not every firm saw a surge.
- Reuters did not measure AI involvement; the link is the view of firms and experts.
- This is why automation that stays safe matters.

**4. Closed loop.** Message: self-evolving means a loop with a gate, not an AI editing production.
- Observe, learn, test, approve, deploy, monitor, roll back.
- The LLM may only appear in the learn step.
- Everything after is code or a person.

**5. Techniques.** Message: seven techniques, each a known engineering practice.
- Drift detection, continual learning with replay, detection as code.
- Adversary emulation, playbook synthesis, self-healing, feedback labelling.
- Next slide names the components.

**6. Components.** Message: every stage has a maintained open-source component.
- Wazuh, Suricata, pySigma and sigma-cli, SigmaHQ rules, Caldera, Atomic Red Team, Evidently, MLflow, Shuffle.
- Licences differ: GPL, AGPL, LGPL, Apache, MIT, DRL for rules; check before embedding.
- Versions and dates are as of December 2026.

**7. Reference architecture.** Message: agents draft, a pipeline decides, merge deploys.
- Rules live in Git; the drafter can only open a merge request.
- Emulation and drift monitoring feed gaps back to the drafter.
- Control plane: signed releases, human approval, audit log.

**8. Deploying.** Message: a working base is a few commands.
- Wazuh all-in-one quickstart; Caldera from source; sigma-cli in CI.
- Sigma commands were run for this deck; Wazuh and Caldera lines come from the docs.
- Caldera has default credentials; change them.

**9. Worked example.** Message: the gate turns a plausible draft into a measured decision.
- v1 reached 29.9 false positives per 10,000 events (limit 25) and was rejected.
- v2 adds a parent-process filter: 0.0 false positives, 0.75 recall, goes to shadow mode with human approval.
- Same rule converted to Splunk SPL and Lucene by pySigma. Uncovered certutil events remind us to track coverage per technique. Data are synthetic.

**10. Safety controls.** Message: five controls make automatic change reversible and accountable.
- Promotion gate, human approval, rollback, audit log, poisoning defence.
- The drafter may not edit the gate, thresholds, repository settings or the log.
- Approval matrix is in the appendix.

**11. Evaluation.** Message: measure on a time split; let drift open a ticket, not update in place.
- Evidently PSI output: week 12 shows drift in anomaly score (0.712), other column ok.
- TESSERACT: up to 50% performance drop when evaluation ignored time and class balance.
- Emulation gaps become labelled data.

**12. Our research (topic 1).** Message: our papers address confidence, shared learning and low-label data.
- Uncertainty paper (Scopus Q1), FORTRESS-FL (Scimago Q1), ICONIP paper on low-label logs.
- Each maps to one part of the loop; keep it brief.

**13. Multi-agent auditing.** Message: split the job, and have a separate verifier.
- Planner, tool-using workers in a sandbox, verifier, reporter.
- Not proven means back to the team.

**14. Techniques.** Message: six techniques cover code, cloud, infrastructure and the AI stack.
- Static analysis plus LLM triage, fuzzing and PoC, exploit validation.
- Cloud and config audit, infrastructure scan, AI-stack audit (MCP, skills, agents).

**15. Components.** Message: each technique has an installable component.
- Semgrep, CodeQL, OSS-Fuzz, Buttercup, Trivy, Prowler, A.I.G, MCP SDK.
- CodeQL CLI needs a commercial licence for closed-source code; Buttercup is AGPL-3.0.
- Tools not verified were left out.

**16. Reference architecture.** Message: workers act only through a gateway; the verifier sees artifacts only.
- MCP server as tool gateway with allowlist, schema checks, logs.
- Sandboxes per resource type; read-only cloud access.

**17. Deploying.** Message: scanners install in minutes; a full cyber reasoning system needs a large host.
- Semgrep run for this deck; A.I.G pip packages installed.
- Buttercup: 8 cores, 16 GB, 100 GB, Docker, an LLM API key; commands from the README, not run here.

**18. Worked example.** Message: the verifier accepts only what it can reproduce.
- Semgrep found 3 of 4 planted bugs; 2 were reproduced and accepted; the md5 finding went to human review.
- The SQL injection was missed; a verifier cannot recover a bug the scanner never reports.
- A child process is not a sandbox; use containers or microVMs.

**19. Least privilege.** Message: one identity, few tools, no network.
- Example policy: read-only tools, caps on calls, cost and time.
- Rule of Two (Meta, Oct 2025); CAISI result: all 13 models attacked successfully.

**20. Failure modes.** Message: each failure mode has a control.
- False findings, duplicates, wrong bug, shallow patch, empty result as benign, injection, cost.
- Controls: PoC required, dedupe, intended-target check, explicit unknown state.

**21. Evaluation.** Message: public benchmarks show the ceiling; your own golden set shows your recall.
- CyberGym: 1,507 instances in 188 projects; top pairs about 20% in the ICLR version.
- Report precision, recall, duplicates and dollars per verified finding.
- Our 3/4 is a toy run, not a benchmark.

**22. Our research (topic 2).** Message: attack-path scoring and explainable detection.
- CAPS (Scimago Q1) on LLM deployment stacks; XHBot (Scimago Q1).
- Connection: prioritising chained findings; giving reviewers evidence.

**23. A.I.G.** Message: Tencent Zhuque Lab publishes an Apache-2.0 platform for auditing AI systems.
- Six scanners: infra, MCP, skill, agent, prompt security, compliance; v4.6.12 on 26 Nov 2026.
- Also the Agent Security Drill skill (29 Jun 2026).

**24. A.I.G architecture.** Message: rule-first, LLM-augmented; an instance of the topic 2 pattern.
- MCP scan: code audit, static rules, LLM verification. Prompt eval uses a judge model.
- Topic 1 link is only rule data: versioned YAML, CI-validated, weekly releases. A.I.G does not claim to learn by itself.

**25. Installing A.I.G.** Message: Docker for the platform, pip for single scanners.
- Real output: aig-infra-scan loads 164 fingerprints and 2,581 vulnerability records; reports nothing on a plain web server.
- No authentication: do not expose it.

**26. Blue Team Bot.** Message: agent teams plus experts who choose targets and verify.
- Version 1.0 single agent; 4.0 agent teams and harness engineering (lab's words).
- Roles and models are not named in the article; not released as a repository.

**27. Results and limits.** Message: strong, but vendor-reported.
- 33 zero-days (17 critical or high); 102 of 104 XBOW challenges; DeepSeek harness study: 25.5% via hidden Unicode in files, 0.0% as text.
- Lab says verification and exploitation of complex flaws remain hard; one harness, simulated side effects.

**28. Summary.** Message: both topics need a check between AI and action.
- Loop; team; maintained components; gate, least privilege, rollback, measured false positives.

**29. Questions.** Keep 1.5 minutes; the appendix has controls, code file list and all sources.
