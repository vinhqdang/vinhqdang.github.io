"""Score drift with Evidently (pip install evidently 'pandas<3' numpy; 0.7.23 needs pandas<3)."""
import numpy as np, pandas as pd
from evidently import Report, Dataset, DataDefinition
from evidently.presets import DataDriftPreset
rng = np.random.default_rng(7)
mk = lambda m, s, n: pd.DataFrame({"anomaly_score": rng.normal(m, s, n),
                                   "bytes_out": rng.lognormal(8, 1, n)})
ref = mk(0.0, 1.0, 20000)
dd = DataDefinition(numerical_columns=["anomaly_score", "bytes_out"])
for week, cur in (("w01", mk(0.0, 1.0, 5000)), ("w12", mk(0.8, 1.3, 5000))):
    snap = Report([DataDriftPreset(method="psi")]).run(Dataset.from_pandas(cur, data_definition=dd),
                                                       Dataset.from_pandas(ref, data_definition=dd))
    for m in snap.dict()["metrics"]:
        if m["metric_name"].startswith("ValueDrift"):
            col = m["metric_name"].split("column=")[1].split(",")[0]
            print(f"{week}  {col:<14} PSI={m['value']:.3f}  {'DRIFT' if m['value'] > 0.1 else 'ok'}")
