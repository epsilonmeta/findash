CAPM analysis for NIFTY50

Files:
- capm_nifty50.ipynb - Jupyter notebook with full interactive analysis.
- capm_run.py - Script to run the same pipeline and save CSV + beta plot.
- requirements-capm.txt - minimal requirements for running the script/notebook.

Quick start (PowerShell):

# Create venv and install dependencies
python -m venv .venv; .\.venv\Scripts\Activate.ps1; python -m pip install --upgrade pip; pip install -r requirements-capm.txt

# Run the script
python capm_run.py --start 2018-01-01 --end 2026-06-04 --rf 0.06

# Open the notebook
jupyter notebook capm_nifty50.ipynb

Notes:
- The script downloads tickers from Wikipedia. If that fails it tries to read `ind_nifty100list.csv` in the same folder.
- Yahoo Finance Indian tickers typically need the `.NS` suffix; the code appends it if missing.
- To use weekly or monthly returns modify the notebook or script to resample prices prior to computing returns.
