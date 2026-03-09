/**
 * BS-MASM: Black-Scholes Mathematical Engine
 * Expected Value (EV+) Calculator for Sports Betting Opportunities
 *
 * Core Formula: EV = (P_win × Payout) - (P_loss × Stake)
 * Extended with Black-Scholes-inspired volatility adjustment:
 *   EV_adj = EV × e^(σ√T) / (1 + r×T)
 *
 * Where:
 *   σ  = implied volatility of the market (spread variance)
 *   T  = time-to-event fraction (remaining game time / total time)
 *   r  = risk-free drift rate (market liquidity factor)
 */

export interface EVInput {
  /** Decimal odds offered by the sportsbook (e.g. 2.5 = +150 American) */
  decimalOdds: number;
  /** Model's estimated true probability of the outcome (0–1) */
  trueProbability: number;
  /** Stake amount in USD */
  stake: number;
  /** Implied volatility: std dev of odds movement in recent window */
  impliedVolatility?: number;
  /** Time fraction remaining in game (1.0 = game start, 0.0 = final whistle) */
  timeToEvent?: number;
  /** Market liquidity factor (drift rate) */
  riskFreeDrift?: number;
}

export interface EVResult {
  /** Raw expected value in USD */
  rawEV: number;
  /** Volatility-adjusted EV in USD */
  adjustedEV: number;
  /** Edge percentage over the market */
  edgePercent: number;
  /** Kelly Criterion optimal bet fraction */
  kellyFraction: number;
  /** Implied probability from the decimal odds */
  impliedProbability: number;
  /** Probability arbitrage gap */
  probArbitrage: number;
  /** Signal classification */
  signal: 'STRONG_BUY' | 'BUY' | 'NEUTRAL' | 'SELL' | 'STRONG_SELL';
  /** Confidence score 0–100 */
  confidence: number;
  /** EV per unit of volatility (Sharpe-like ratio) */
  sharpRatio: number;
}

/**
 * Standard normal CDF approximation (Abramowitz & Stegun)
 * Used for Black-Scholes d1/d2 confidence intervals
 */
export function standardNormalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const poly = t * (a1 + t * (a2 + t * (a3 + t * (a4 + t * a5))));
  const y = 1.0 - poly * Math.exp(-absX * absX);

  return 0.5 * (1.0 + sign * y);
}

/**
 * Black-Scholes d1 parameter adapted for sports probability pricing
 * d1 = [ln(P_model / P_implied) + (r + σ²/2) × T] / (σ√T)
 */
export function computeD1(
  modelProb: number,
  impliedProb: number,
  volatility: number,
  timeToEvent: number,
  drift: number
): number {
  if (volatility <= 0 || timeToEvent <= 0) return 0;
  const logRatio = Math.log(modelProb / impliedProb);
  const numerator = logRatio + (drift + (volatility * volatility) / 2) * timeToEvent;
  const denominator = volatility * Math.sqrt(timeToEvent);
  return numerator / denominator;
}

/**
 * Primary EV calculation function
 * Implements full Black-Scholes-inspired expected value model
 */
export function calculateEV(input: EVInput): EVResult {
  const {
    decimalOdds,
    trueProbability,
    stake,
    impliedVolatility = 0.15,
    timeToEvent = 0.5,
    riskFreeDrift = 0.02,
  } = input;

  // Validate inputs
  const safeOdds = Math.max(decimalOdds, 1.001);
  const safeProb = Math.max(0.001, Math.min(0.999, trueProbability));
  const safeStake = Math.max(0.01, stake);

  // --- Core Probability Metrics ---
  const impliedProbability = 1 / safeOdds;
  const probArbitrage = safeProb - impliedProbability;

  // --- Raw Expected Value ---
  // EV = (P_win × Net_Payout) - (P_loss × Stake)
  const netPayout = (safeOdds - 1) * safeStake;
  const rawEV = safeProb * netPayout - (1 - safeProb) * safeStake;

  // --- Black-Scholes Volatility Adjustment ---
  // Adjust EV by market volatility and time decay
  const safeVol = Math.max(0.001, impliedVolatility);
  const safeT = Math.max(0.001, Math.min(1.0, timeToEvent));

  // e^(σ√T): Volatility expansion factor
  const volExpansion = Math.exp(safeVol * Math.sqrt(safeT));

  // 1 + r×T: Drift-adjusted discount
  const driftDiscount = 1 + riskFreeDrift * safeT;

  const adjustedEV = rawEV * (volExpansion / driftDiscount);

  // --- Edge Calculation ---
  const edgePercent = probArbitrage * 100;

  // --- Kelly Criterion ---
  // f* = (b×p - q) / b  where b = net odds, p = win prob, q = loss prob
  const b = safeOdds - 1;
  const kellyFraction = Math.max(0, (b * safeProb - (1 - safeProb)) / b);

  // --- BS d1/d2 Confidence Scoring ---
  const d1 = computeD1(safeProb, impliedProbability, safeVol, safeT, riskFreeDrift);
  const d2 = d1 - safeVol * Math.sqrt(safeT);

  const nd1 = standardNormalCDF(d1);
  const nd2 = standardNormalCDF(d2);

  // Combine nd1 & nd2 for confidence (0–100)
  const rawConfidence = (nd1 * 0.6 + nd2 * 0.4) * 100;
  const confidence = Math.min(99, Math.max(1, rawConfidence));

  // --- Sharpe-like Ratio ---
  const sharpRatio = safeVol > 0 ? adjustedEV / (safeVol * safeStake) : 0;

  // --- Signal Classification ---
  let signal: EVResult['signal'];
  if (edgePercent >= 8 && kellyFraction >= 0.05) {
    signal = 'STRONG_BUY';
  } else if (edgePercent >= 3 && kellyFraction >= 0.02) {
    signal = 'BUY';
  } else if (edgePercent >= -1 && edgePercent < 3) {
    signal = 'NEUTRAL';
  } else if (edgePercent >= -5) {
    signal = 'SELL';
  } else {
    signal = 'STRONG_SELL';
  }

  return {
    rawEV,
    adjustedEV,
    edgePercent,
    kellyFraction,
    impliedProbability,
    probArbitrage,
    signal,
    confidence,
    sharpRatio,
  };
}

/**
 * Batch EV calculation across multiple market lines
 * Returns sorted by adjusted EV descending
 */
export function batchCalculateEV(inputs: EVInput[]): Array<EVResult & { index: number }> {
  return inputs
    .map((input, index) => ({ ...calculateEV(input), index }))
    .sort((a, b) => b.adjustedEV - a.adjustedEV);
}

/**
 * Market implied volatility estimator from odds time series
 * Uses log-return standard deviation
 */
export function estimateImpliedVolatility(oddsHistory: number[]): number {
  if (oddsHistory.length < 2) return 0.15;

  const logReturns: number[] = [];
  for (let i = 1; i < oddsHistory.length; i++) {
    const prev = oddsHistory[i - 1];
    const curr = oddsHistory[i];
    if (prev > 0 && curr > 0) {
      logReturns.push(Math.log(curr / prev));
    }
  }

  if (logReturns.length === 0) return 0.15;

  const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
  const variance =
    logReturns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / logReturns.length;

  return Math.sqrt(variance * 252); // Annualized
}

/**
 * Format EV result for terminal display
 */
export function formatEVForTerminal(result: EVResult, label: string): string {
  const sign = result.adjustedEV >= 0 ? '+' : '';
  const edgeSign = result.edgePercent >= 0 ? '+' : '';
  return [
    `[${label}]`,
    `  RAW_EV    : ${sign}$${result.rawEV.toFixed(2)}`,
    `  ADJ_EV    : ${sign}$${result.adjustedEV.toFixed(2)}`,
    `  EDGE      : ${edgeSign}${result.edgePercent.toFixed(2)}%`,
    `  KELLY     : ${(result.kellyFraction * 100).toFixed(2)}%`,
    `  CONFIDENCE: ${result.confidence.toFixed(1)}%`,
    `  SHARPE    : ${result.sharpRatio.toFixed(3)}`,
    `  SIGNAL    : ${result.signal}`,
  ].join('\n');
}
