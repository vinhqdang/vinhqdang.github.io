// Add new items to the top of this list.
window.siteUpdates = [
  {
    date: "December 2026",
    type: "Publication",
    title: "Paper accepted in the Journal of Digital Economy: is there a productivity dividend from the internet?",
    summary:
      "\"Searching for the digital dividend: Internet diffusion and productivity growth in 149 economies, 1996-2025\" has been accepted for publication in the Journal of Digital Economy (ISSN 2773-0670). Digital technologies are widely expected to speed up productivity growth, so the paper asks whether that dividend shows up in three decades of data. Within countries, years with a higher share of internet users were not years of faster labour-productivity growth, while economies that adopted faster also grew faster across countries, which is consistent with faster-growing economies adopting sooner. Using Panel-DOSE, a debiased machine-learning estimator for panel data, the paper also finds no robust difference by schooling, initial productivity or time since internet take-off, and shows that some apparent gradients depend on which productivity dataset is used. The results are observational and do not measure the causal return to connectivity investment. The journal is SCImago Q1 and at the 96th Scopus percentile.",
    href: "./publications.html",
    cta: "See publications",
    featured: true
  },
  {
    date: "December 2026",
    type: "Publication",
    title: "New paper in the International Journal of Law and Management: rules for remote work managed by AI",
    summary:
      "\"Governing the invisible workplace: a tripartite regulatory framework for remote work in the age of artificial intelligence\" was published online in the International Journal of Law and Management (Emerald) on 26 October 2026. When a salaried employee works remotely from another country and is managed partly by algorithms, five legal questions are left open: which country's law applies, who is accountable for decisions an AI makes as an employer, who owns work produced with AI help, how much monitoring is acceptable, and whether there is still a right to switch off. Comparing the EU, the USA, the UK, Australia and ASEAN with Vietnam as a case study (including Vietnam's new AI Law and Personal Data Protection Law), the paper proposes one framework with five concrete measures, among them an \"algorithmic employer\" doctrine with a clear way to assign liability. The journal is SCImago Q1.",
    href: "https://doi.org/10.1108/IJLMA-06-2026-0350",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "December 2026",
    type: "Publication",
    title: "VOUCH is out in Machine Learning (Springer): statistical certificates that a model has forgotten",
    summary:
      "\"VOUCH: Anytime-Valid Certificates for Machine Unlearning via Paired-Canary Hypothesis-Betting\" is now published in Machine Learning (vol. 116, article 1). When a provider says it has removed someone's data from a language model, there is usually no way to check. VOUCH plants pairs of look-alike \"canary\" records before training and lets a fair coin decide which one of each pair is trained on and later deleted; if forgetting really happened, the two twins become indistinguishable. Betting-based statistics then turn the stream of comparisons into a certificate that stays valid however long an auditor keeps watching, and an alarm that fires when a model still remembers. On the TOFU and MUSE-News benchmarks across three model families, it certifies genuine unlearning, flags models that were never unlearned within tens of pairs, and exposes gradient ascent that forgets only by breaking the model. The paper is explicit about scope: the certificate covers a declared set of tests on the planted cohort, under a provider that runs the unlearning honestly. Machine Learning is SCIE-indexed, SCImago Q1 and at the 77th Scopus percentile.",
    href: "https://doi.org/10.1007/s10994-026-07196-7",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "December 2026",
    type: "Publication",
    title: "New paper in the Journal of Computational Law and Legal Technology: checking whether a retrieved law is still in force",
    summary:
      "\"Conformal-Inspired Overdue-Risk Scoring for Validity-Aware Legal Retrieval-Augmented Question Answering\" is out in the Journal of Computational Law and Legal Technology (Bon View), open access. Legal question-answering systems that retrieve statutes rarely ask whether a provision has since been amended or repealed. The paper estimates that risk from the corpus's own amendment history: it compares a document's age with the ages at which provisions in the same corpus were actually amended or repealed, with no hand-tuned decay curve, and uses the score to down-rank risky articles. On the Zalo AI Legal Text Retrieval benchmark (Vietnamese law), it kept the same top-1 accuracy as the earlier hand-set method while flagging fewer outdated citations at a low discount weight; the paper reports this as descriptive evidence from an age-only proxy.",
    href: "https://doi.org/10.47852/bonviewJCLLT620212255",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "December 2026",
    type: "Award",
    title: "Elsevier Mathematical Sciences Sponsorship Fund awards US$4,000 to Cất Cánh, an AI competition pathway for women with disabilities",
    summary:
      "Our project \"Cất Cánh (Takeoff): An Inclusive AI Competition Pathway for Women with Disabilities\" has been selected for a US$4,000 grant from Elsevier's 2026 Mathematical Sciences Sponsorship Fund, in the category of gender equality and accessibility for mathematicians with disabilities. It is a free pathway for women with disabilities in Vietnam who are new to AI, with three stages: learn the basics at their own pace, build a team project on a real problem, and take the best work to AI competitions. The project has its own website, and the initiative is run from British University Vietnam.",
    href: "https://inclusive-ai-pathway.github.io/",
    cta: "Visit the project site",
    featured: true
  },
  {
    date: "November 2026",
    type: "Publication",
    title: "New paper in IEEE Access: does a rubric help small models improve their prompts?",
    summary:
      "\"Does Rubric-Guided Refinement Improve Prompts from Small-Model Optimizers?\" (led by Linh Nguyen, with Minh Ngoc Dinh, Thuy Nguyen and me) is out in IEEE Access, open access. A popular idea is to ask a language model to grade a prompt against a rubric, rewrite it, and keep the rewrite only if it does better on validation questions. We re-tested this carefully after an earlier evaluation turned out to have a validation leak, with a repaired loop and decision rules fixed in advance. Most failed rewrites had simply lost the required answer format, so the first test could not tell a bad idea from a bad treatment. Once the format was protected, the rubric-guided version won in 1 setting and lost in 3, while a plain rewrite with the same protection gained 3.8 points on average. Larger models improved the prompts too, but again a rubric-free rewrite did about as well. The paper concludes that the rubric is not shown to help, and limits its claims to Qwen3 targets, nine tasks and the optimizers tested. IEEE Access is SCIE-indexed, SCImago Q1 and at the 91st Scopus percentile.",
    href: "https://doi.org/10.1109/ACCESS.2026.3757210",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "November 2026",
    type: "Publication",
    title: "Paper on vehicle routing with stochastic demands accepted in Computers and Operations Research",
    summary:
      "\"Optimal-stopping recourse for vehicle routing with simultaneous pickup, delivery, and stochastic demands\" (with Hoang-Viet Vu and Phuc-Son Nguyen) has been accepted for publication in Computers and Operations Research (Elsevier). When a vehicle both picks up and delivers, its load drifts randomly along the route, and a capacity breach in the middle forces expensive emergency recourse. Two cheaper options exist: hand the rest of the route to a standby vehicle, or detour to the depot and unload. We treat the choice of when to act, and with which option, as a finite-horizon optimal-stopping problem, and propose BATON, a data-driven policy that estimates the cost of continuing from each stop by backward induction with monotone regression. It needs no tuning threshold and runs in milliseconds per route. We prove why labelling routes by their endpoint and using myopic break-even thresholds both fail, and bound the cost of acting too early; the propositions are machine-checked in Lean 4. On the Dethloff and Salhi-Nagy benchmarks and new instances built from road networks and retail locations in five cities, BATON had the lowest expected cost among the implementable policies we compared under the conservative planning regimes. The paper also reports where it does not win: on deterministic plans it is statistically tied with a strong baseline trained on the same data, and on the city instances returning to the depot rarely pays off. Computers and Operations Research has published operations research since 1974. It is SCIE-indexed, SCImago Q1 in Management Science and Operations Research (SJR 1.584, h-index 202), and at the 94th Scopus percentile.",
    href: "https://www.sciencedirect.com/journal/computers-and-operations-research",
    cta: "About the journal",
    featured: true
  },
  {
    date: "November 2026",
    type: "Publication",
    title: "New paper at ICONIP 2026 on local LLMs for log anomaly detection",
    summary:
      "\"Local LLM-Guided Counterfactual Augmentation for Low-Label Log Anomaly Detection\" (led by Dat Le, with Anh Vu Le, Sutharshan Rajasegarar, Thanh Thi Nguyen, Minh Ngoc Dinh, Maia Angelova, Wei Luo, Thach Ngo and me) appears in the proceedings of ICONIP 2026 (Springer CCIS, CORE rank B). A local language model is used only offline, to rewrite training log windows into label-changing variants such as a failure becoming a recovery; the deployed detector stays a light TF-IDF classifier with no LLM calls. On a fixed HDFS split this helped in the low-label setting for one generator configuration, while the gains were smaller elsewhere and BGL and Thunderbird were already near ceiling. The paper presents this as feasibility evidence, not a scaling claim.",
    href: "https://doi.org/10.1007/978-981-92-8230-2_34",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "November 2026",
    type: "Publication",
    title: "New paper in Technological Sustainability on AI for environmental governance",
    summary:
      "\"From compliance to resilience: a functional framework for AI-enabled environmental governance\" is out in Technological Sustainability (Emerald). The paper asks what really counts as AI in corporate environmental governance, and why so much of it only automates compliance reporting. It proposes a four-layer framework (sensing, decision, institutional, equity) and argues that buying sensing tools without building the decision and institutional layers yields compliance, not resilience, especially for SMEs in middle-income economies. The journal is at the 80th Scopus percentile (Q1) and SCImago Q2.",
    href: "https://doi.org/10.1108/TECHS-08-2026-0184",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "November 2026",
    type: "Publication",
    title: "New paper at FDSE 2026 on object hallucination in vision-language models, with two first-year students",
    summary:
      "\"Unraveling Object Hallucination in Vision-Language Models: From Scene Complexity to Visual Grounding\" (with Phuong Lan Nguyen and Hoang Viet Vu, who were first-year undergraduates when they did this work) appears in the FDSE 2026 proceedings (Springer CCIS). Do cluttered scenes make a vision-language model invent objects? On LLaVA-1.5-7B and MS COCO, we find the link between visual complexity and hallucination is weak and even changes direction with the complexity measure, and removing image content helps only when the removal is small. What predicts hallucination best is how well each mentioned object is grounded in the image: a lightweight detector reaches a ROC-AUC of 0.85 mostly from grounding features.",
    href: "https://doi.org/10.1007/978-981-92-8107-7_7",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "November 2026",
    type: "Publication",
    title: "New paper in the International Journal of Machine Learning and Cybernetics: fuzzy-conformal graph neural networks",
    summary:
      "\"Fuzzy-conformal graph neural networks with distribution-free coverage guarantees for cybersecurity anomaly detection\" is now published in the International Journal of Machine Learning and Cybernetics (Springer). It joins fuzzy rule-based message passing with a community-wise conformal calibration, so that each alert comes with a set of candidate attack classes, a coverage guarantee conditional on the region of the network, and readable IF-THEN rules. It is evaluated on seven public cybersecurity benchmarks. The journal is SCIE-indexed, SCImago Q2, and at the 74th Scopus percentile.",
    href: "https://doi.org/10.1007/s13042-026-03371-3",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "November 2026",
    type: "Publication",
    title: "Paper on green credit policy and FinTech accepted in FinTech and Sustainable Innovation",
    summary:
      "\"Screening Green from Grey: FinTech Infrastructure and the Threshold Effectiveness of Green Credit Policy\" has been accepted for publication in FinTech and Sustainable Innovation (Bon View Publishing). The paper asks when green credit policy actually separates green from polluting borrowers, and how the strength of a region's FinTech infrastructure shapes that effect.",
    href: "https://ojs.bonviewpress.com/index.php/FSI",
    cta: "About the journal",
    featured: true
  },
  {
    date: "November 2026",
    type: "Publication",
    title: "VOUCH accepted in Machine Learning (Springer)",
    summary:
      "\"VOUCH: Anytime-Valid Certificates for Machine Unlearning via Paired-Canary Hypothesis-Betting\" is accepted in Machine Learning. It plants paired ghost canaries before training and uses betting statistics that stay valid however long an auditor watches. An interactive, in-browser explainer walks through the algorithm.",
    href: "./vouch_explained.html",
    cta: "Open the explainer",
    featured: true
  },
  {
    date: "July 2026",
    type: "Publication",
    title: "New paper on work-integrated learning in Vietnamese higher education",
    summary:
      "\"Work-integrated learning in Vietnamese higher education: governance models, institutional diversity and graduate employability in the Asian century\" (with Thi-Hong-Hanh Nguyen) is out in Higher Education, Skills and Work-based Learning (Emerald). A comparative case study across six Vietnamese universities identifying five distinct WIL governance models.",
    href: "https://doi.org/10.1108/HESWBL-05-2026-0390",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "July 2026",
    type: "Publication",
    title: "New paper on explainable graph neural networks for social bot detection",
    summary:
      "\"XHBot: eXplainable Heterophily-aware Graph Neural Networks for Social Bot Detection\" (with Phuong-Lan Nguyen, Dat Le, and Minh Ngoc Dinh) appears in EAI Endorsed Transactions on AI and Robotics. XHBot reaches an F1 of 0.9474 on TwiBot-20, improving over recent baselines by 9.64%, with a forensic explanation module for platform moderation.",
    href: "https://doi.org/10.4108/airo.12969",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "May 2026",
    type: "Publication",
    title: "New paper at IndabaX Nigeria 2026, published in PMLR",
    summary:
      "\"FedFairGNN: A Privacy-Preserving and Fairness-Aware Federated Graph Neural Network for Fraud Detection\" (with Ngoc-Son-An Nguyen) appears in Proceedings of Machine Learning Research, volume 319, pages 74-86, from IndabaX Nigeria 2026 at the University of Ibadan. PMLR is Scopus-indexed, with roughly 92% of its volumes covered.",
    href: "https://proceedings.mlr.press/v319/dang26a.html",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "April 2026",
    type: "Publication",
    title: "New paper in SN Computer Science on uncertainty-aware intrusion detection",
    summary:
      "\"Utilizing Uncertainty Measures to Improve the Performance of Intrusion Detection Systems\" is out in SN Computer Science. It combines nine SPROUT uncertainty measures with distance-based metrics and Isolation Forest to cut false negative rates for minority attack classes by up to 50% on CICIDS 2017 while keeping accuracy above 98%.",
    href: "https://doi.org/10.1007/s42979-026-04923-8",
    cta: "Read the paper",
    featured: true
  },
  {
    date: "March 2026",
    type: "Research",
    title: "Research profile passes 900 citations and 60+ Scopus-indexed publications",
    summary:
      "A current milestone across the publication and citation record, reflecting continued work in AI, cyber security, and trustworthy data systems.",
    href: "https://scholar.google.com/citations?hl=en&user=oLXKzkQAAAAJ&view_op=list_works&sortby=pubdate",
    cta: "View Scholar profile",
    featured: true
  },
  {
    date: "March 2026",
    type: "Site",
    title: "Personal website launched",
    summary:
      "This site now has a dedicated updates area so new talks, publications, awards, media mentions, and teaching milestones can be shared in one place.",
    href: "./updates.html",
    cta: "Browse all updates",
    featured: false
  },
  {
    date: "April 2025",
    type: "Talk",
    title: "Shared expert perspectives on data strategy and biometrics in banking",
    summary:
      "Spoke at the World Financial Innovation Series 2025 on building data culture for banking and the implications of biometric evolution for user experience.",
    href: "https://www.buv.edu.vn/research/",
    cta: "Read BUV coverage",
    featured: true
  }
];
