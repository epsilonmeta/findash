"""
capm_run.py

A small script variant of the notebook `capm_nifty50.ipynb` which:
- fetches NIFTY50 tickers (Wikipedia fallback to local CSV `ind_nifty100list.csv`),
- downloads adjusted close prices via yfinance for tickers + NIFTY index (^NSEI),
- computes daily excess returns using an annual risk-free rate,
- runs OLS CAPM regressions per stock vs market, and
- writes a results CSV and a beta-distribution PNG.

Usage:
    python capm_run.py --start 2018-01-01 --end 2026-06-04 --rf 0.06

This script avoids plotting interactive notebooks; it saves plots to files.
"""

import argparse
import pandas as pd
import numpy as np
import yfinance as yf
try:
    import statsmodels.api as sm
    _HAS_STATSMODELS = True
except Exception:
    sm = None
    _HAS_STATSMODELS = False
import matplotlib.pyplot as plt
import os


def get_nifty_tickers():
    try:
        wiki_url = 'https://en.wikipedia.org/wiki/NIFTY_50'
        tables = pd.read_html(wiki_url)
        tickers = None
        for t in tables:
            cols = [c.lower() for c in t.columns.astype(str)]
            if 'symbol' in cols or 'ticker' in cols or 'isin' in cols:
                for col in t.columns:
                    if 'symbol' in str(col).lower() or 'ticker' in str(col).lower():
                        tickers = t[col].astype(str).str.replace('\n','').str.strip().tolist()
                        break
            if tickers is not None:
                break
        if tickers is None:
            raise ValueError('Could not find tickers table on Wikipedia page')
        nifty_tickers = [s if s.endswith('.NS') else s + '.NS' for s in tickers]
        return list(dict.fromkeys(nifty_tickers))[:60]
    except Exception as e:
        print('Wikipedia fetch failed:', e)
        # fallback
        if os.path.exists('ind_nifty100list.csv'):
            df_local = pd.read_csv('ind_nifty100list.csv')
            col_candidates = [c for c in df_local.columns if c.lower() in ('symbol','ticker','code','stock','scrip')]
            if col_candidates:
                col = col_candidates[0]
                nifty_tickers = df_local[col].astype(str).str.strip().tolist()
                nifty_tickers = [s if s.endswith('.NS') else s + '.NS' for s in nifty_tickers]
                return list(dict.fromkeys(nifty_tickers))[:60]
        raise RuntimeError('Could not obtain tickers from Wikipedia or local CSV')


def download_prices(symbols, start, end):
    print('Downloading price data for', len(symbols), 'symbols...')
    data = yf.download(symbols, start=start, end=end, progress=True, group_by='ticker', auto_adjust=True)
    if isinstance(data.columns, pd.MultiIndex):
        adj_close = pd.DataFrame({sym: data[sym]['Close'] for sym in symbols if sym in data})
    else:
        adj_close = data['Close'].to_frame()
    adj_close = adj_close.dropna(how='all')
    return adj_close


def run_capm(adj_close, market_symbol='^NSEI', rf_annual=0.06, trading_days=252):
    returns = adj_close.pct_change().dropna(how='all')
    returns = returns.asfreq('B').ffill().dropna(how='all')
    rf_daily = (1 + rf_annual) ** (1.0 / trading_days) - 1
    if market_symbol not in returns.columns:
        raise KeyError(f'Market symbol {market_symbol} not found in returns columns')
    market_returns = returns[market_symbol].rename('Market')
    stock_symbols = [s for s in returns.columns if s != market_symbol]
    results = []
    for sym in stock_symbols:
        y = returns[sym] - rf_daily
        df = pd.concat([y, market_returns - rf_daily], axis=1).dropna()
        df.columns = [sym, 'Market']
        if df.shape[0] < 30:
            continue
        X = df['Market'].to_numpy().reshape(-1, 1)
        # add constant
        Xc = np.column_stack([np.ones(len(X)), X])
        yv = df[sym].to_numpy()
        if _HAS_STATSMODELS:
            X_sm = sm.add_constant(df['Market'])
            model = sm.OLS(df[sym], X_sm).fit()
            alpha = model.params['const']
            beta = model.params['Market']
            t_alpha = model.tvalues['const']
            t_beta = model.tvalues['Market']
            r2 = model.rsquared
        else:
            # simple OLS via numpy
            beta_params, residuals, rank, s = np.linalg.lstsq(Xc, yv, rcond=None)
            alpha = float(beta_params[0])
            beta = float(beta_params[1])
            n = len(yv)
            k = Xc.shape[1]
            y_mean = yv.mean()
            ssr = float(np.sum((yv - Xc.dot(beta_params)) ** 2))
            s2 = ssr / float(n - k)
            try:
                cov = s2 * np.linalg.inv(Xc.T.dot(Xc))
                se = np.sqrt(np.diag(cov))
                t_alpha = float(alpha / se[0])
                t_beta = float(beta / se[1])
            except Exception:
                t_alpha = np.nan
                t_beta = np.nan
            sst = float(np.sum((yv - y_mean) ** 2))
            r2 = 1.0 - ssr / sst if sst != 0 else np.nan
        results.append({
            'symbol': sym,
            'alpha_daily': alpha,
            'beta': beta,
            't_alpha': t_alpha,
            't_beta': t_beta,
            'r2': r2,
            'n_obs': int(df.shape[0])
        })
    res_df = pd.DataFrame(results).sort_values('beta')
    res_df['alpha_annual'] = (1 + res_df['alpha_daily']) ** trading_days - 1
    res_df['alpha_annual_pct'] = res_df['alpha_annual'] * 100
    return res_df


def main(args):
    start = args.start
    end = args.end
    rf = args.rf
    market = args.market
    out_csv = args.output
    out_plot = args.plot

    tickers = get_nifty_tickers()
    symbols = tickers + [market]

    adj_close = download_prices(symbols, start, end)
    print('Price data downloaded; shape:', adj_close.shape)

    res = run_capm(adj_close, market_symbol=market, rf_annual=rf)
    res.to_csv(out_csv, index=False)
    print('Saved results to', out_csv)

    # Plot beta distribution
    plt.figure(figsize=(10,5))
    plt.hist(res['beta'].dropna(), bins=20, alpha=0.7)
    plt.title('Beta distribution for NIFTY50 stocks')
    plt.xlabel('Beta')
    plt.ylabel('Count')
    plt.savefig(out_plot)
    print('Saved beta distribution plot to', out_plot)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description='CAPM run for NIFTY50')
    p.add_argument('--start', default='2018-01-01')
    p.add_argument('--end', default=pd.Timestamp('today').strftime('%Y-%m-%d'))
    p.add_argument('--rf', type=float, default=0.06, help='annual risk-free rate (e.g., 0.06)')
    p.add_argument('--market', default='^NSEI')
    p.add_argument('--output', default='capm_results_nifty50.csv')
    p.add_argument('--plot', default='beta_dist.png')
    args = p.parse_args()
    main(args)
