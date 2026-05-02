## Quick orientation

This workspace is primarily a collection of Jupyter notebooks and a single Streamlit-based options payoff UI. The key runnable artifact is the Streamlit app derived from the notebook content in `options_payoff_app.py` (see notes below).

## Big-picture architecture

- UI: `options_payoff_app.py` implements a Streamlit UI that exposes strategy selection, parameter inputs and a Plotly payoff chart.
- Core logic: `OptionsStrategies` (inside `options_payoff_app.py`) contains pure, vectorized strategy payoff functions (e.g. `long_call`, `iron_condor`, `butterfly_spread`).
- Data flow: sidebar inputs -> price grid (numpy) -> strategy function -> pandas DataFrame -> Plotly figure -> Streamlit display.
- Other files: many analytical notebooks (e.g. `Momentum-VS-20Oct2025.ipynb`, `yfinance-template.ipynb`) and CSVs (`main_df_weights.csv`, `ind_nifty100list.csv`) are used for data exploration; they are not wired into the Streamlit app.

## Important gotchas and conventions (project-specific)

- `options_payoff_app.py` is NOT a normal single-file script: it contains exported notebook JSON/cell structure. Do not assume it is directly runnable. Before running as a Streamlit app extract the code cells or open the original notebook and export to a plain script.
  - Quick options: open the file in VS Code and copy the code cell sources into a clean `app.py`, or run `jupyter nbconvert --to script options_payoff_app.ipynb` if you have an ipynb source.
- Dependencies are pinned in `Requirements.txt`, but that file is a conda-style export (includes build URLs). Prefer creating a conda environment or only install the minimal set below to avoid build issues.

## Minimal environment (recommended)
- Key packages used by the app: numpy==1.26.0, pandas==2.3.1, streamlit==1.48.1, plotly, and any packages required by your chosen Python (the repo seems developed on Python 3.9).
- Example (PowerShell):

  # create env (conda recommended) or use venv
  conda create -n options-env python=3.9 -y; conda activate options-env
  pip install streamlit==1.48.1 numpy==1.26.0 pandas==2.3.1 plotly

## How to run the Streamlit app

- Ensure `options_payoff_app.py` is converted to a runnable script (see gotcha above). Then run:

  streamlit run C:/Users/Epsilonright/options_payoff_app.py

- If you get numpy/pandas binary errors (ABI mismatches), prefer recreating the conda environment using the pinned versions in `Requirements.txt`.

## Examples and pointers for code edits

- Strategy definitions live in `OptionsStrategies` static methods (search for `class OptionsStrategies` inside `options_payoff_app.py`). When adding new strategies follow the same API: vectorized inputs (prices array, numeric params) and return a numpy array of payoffs.
- Metrics: `calculate_strategy_metrics(payoff_data, prices)` returns `max_profit`, `max_loss`, and `breakevens`. Tests/visual checks should use that function.
- Charting: `create_payoff_chart(df, strategy_name, spot_price, strikes)` builds the Plotly figure. Reuse it when adding overlays or annotations.

## Integration points & external dependencies

- There are no external web APIs used by the app. External dependencies are only Python packages (see `Requirements.txt`).
- Data files used in the workspace (not by the Streamlit app directly) include `main_df_weights.csv` and `ind_nifty100list.csv` — search notebooks for how they are loaded if you need to reproduce data pipelines.

## Debugging tips for agents

- If import or ABI errors appear (e.g. `_ARRAY_API not found`), check numpy/pandas versions and prefer the pinned versions in `Requirements.txt`.
- When changing logic, add a small notebook or a short pytest (project currently has no tests) that imports the strategy function and validates a couple of hand-calculated payoffs (happy path + one breakeven case).

## What I couldn't discover automatically

- There is no CI, tests, or a canonical run script. If you want CI or tests added, create minimal unit tests under `tests/` that import `OptionsStrategies` after extracting the runnable script from the notebook.

---
If any section is unclear or you want this to follow a different format (more examples, CI instructions, or an auto-conversion helper to extract code cells), tell me which parts to expand or correct.
