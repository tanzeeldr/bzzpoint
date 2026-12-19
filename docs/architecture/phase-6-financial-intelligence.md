# Phase 6 — Financial Intelligence Engine

**Milestone status:** Initial calculation-engine foundation implemented; acceptance testing and subsequent analytics increments remain.

## Objective

Convert approved financial disclosures into reproducible financial metrics, ratios and trend calculations. All outputs must be traceable to source inputs and must distinguish missing data from zero.

## Delivered in this increment

### 1. Central calculation engine

Source: `src/financial-intelligence.ts`.

The module defines typed ratio metadata and a common calculation result contract:
- Stable calculation code and display name.
- Required input metric names and the exact formula expression.
- Captured input values used in the calculation.
- Result status: `calculated`, `missing_inputs`, `zero_denominator`, `invalid_inputs` or `unusual_base`.
- A human-readable explanation for unavailable or cautionary outputs.

The engine does not fill missing values with zero and does not return NaN or Infinity as a financial result.

### 2. Ratio coverage

The calculation catalogue includes liquidity, profitability, returns, solvency, efficiency and cash-flow ratios: current, quick and cash ratios; gross, operating and net margins; ROE, ROA and ROIC; debt-to-equity and debt ratio; interest coverage; asset, inventory and receivables turnover; operating cash flow ratio; and free cash flow.

The existing ratio analysis now uses the central calculation engine. When the latest selected period cannot be calculated or has a cautionary denominator, the interface explains why rather than silently displaying a numeric result.

### 3. Growth and CAGR helpers

- Year-over-year growth distinguishes missing inputs, a zero prior-year base and a negative prior-year base.
- CAGR is only calculated when the first-period base is positive, the ending value is non-negative and the number of periods is valid.
- Negative-base growth is flagged as unusual and should not be interpreted as a conventional growth rate without context.

### 4. Comparison compatibility helper

A shared compatibility check identifies mixed currencies, reporting bases and mixed illustrative/verified datasets. It does not convert currencies or normalize accounting policies.

## Formula and interpretation policy

- Ratios use the reported values available in the approved company dataset.
- ROE, ROA and several turnover ratios currently use closing balances because consistent opening/average balances are not yet modeled in the current frontend data shape. The UI/documentation must disclose this limitation.
- ROIC requires a separately supported after-tax operating profit; the engine does not invent NOPAT from operating profit.
- Receivables turnover uses revenue as a proxy where credit sales are not separately disclosed.
- Free cash flow subtracts the absolute value of capital expenditure to normalize common sign presentation differences. Researchers should still verify the issuer's cash-flow sign convention.
- Negative denominators are calculated only with an explicit `unusual_base` status and cautionary explanation; zero denominators are not calculated.
- Currency conversion, inflation adjustment, sector-specific accounting normalization and quarterly/TTM harmonization are not part of this increment.

## Data trust and provenance

The application analysis path continues to obtain figures through the existing approved-report selector. Preview data remains explicitly labelled as illustrative. The new engine accepts a supplied figure map and captures the exact input values in each result; it does not persist calculation-result rows to the normalized Supabase tables yet.

**Integration boundary:** Phase 5's normalized `dataset_versions`, `financial_figures` and calculation-result schema are not yet the application's source of truth. Current workspace snapshots remain the persistence model. Server-side calculation execution and durable calculation provenance are deferred until normalized dataset integration is implemented.

## Acceptance checklist

1. A valid ratio returns a finite numeric result and exact input snapshot.
2. Missing metrics return `missing_inputs`, never zero.
3. A zero denominator returns `zero_denominator` with no value.
4. Non-finite inputs/results never produce a numeric result.
5. Negative denominator outputs are marked `unusual_base`.
6. Growth with a zero prior-year value is marked `zero_base`.
7. Growth with a negative prior-year value is flagged `unusual_base`.
8. CAGR is unavailable for non-positive starting values or invalid period counts.
9. Ratio UI shows an explanation when the latest period is unavailable or cautionary.
10. Preview data is not represented as verified issuer data.

## Deferred Phase 6 work

- Automated unit-test suite with deterministic financial fixtures and CI coverage.
- Average-balance ROE/ROA/turnover calculations where opening and closing balances are available.
- Period-aware dataset selection for interim, quarterly, annual and trailing-twelve-month reporting.
- Multi-currency conversion with dated FX rates and transparent conversion provenance.
- Sector-specific metric definitions and accounting-basis normalization.
- Persisted calculation definitions/results/inputs tied to immutable normalized financial figures.
- Financial statement mapping and standardized statement layouts across issuer-specific labels.
- Comparative analysis hardening for fiscal-year mismatch and reporting-period alignment.

Do not describe the complete financial intelligence platform as production-finished until these follow-on items are implemented and tested.


## Increment 2 — statement normalization and comparison safeguards

The next Phase 6 increment adds reusable domain helpers in `src/financial-intelligence.ts`:

- **Average-balance return calculation:** `calculateReturnOnAverageBalance` calculates numerator ÷ average opening/closing balance × 100. It requires both opening and closing balances and intentionally does not silently substitute closing balances. It returns explicit missing, invalid, zero-denominator and unusual-base statuses.
- **Financial statement label normalization:** `standardizeFinancialFigures` maps a conservative set of common issuer labels and aliases to canonical line-item names. It returns unmapped labels and alias collisions separately. It does not overwrite source disclosures or resolve conflicting duplicate aliases automatically; callers must review conflicts.
- **Comparison safeguards:** compatibility now includes reporting period in addition to currency, accounting basis and illustrative-versus-verified source status. Comparative charts are paused when the selected companies do not share a common fiscal period.

### Normalization safety

Line-item aliases are intentionally conservative. A mapped label is a candidate classification, not proof that two accounting presentations are economically identical. Ambiguous or sector-specific labels should remain unmapped for human review. Original source labels and page evidence must be retained alongside canonical mappings in future normalized persistence.

### Additional acceptance checks

11. Average-balance return requires opening and closing values and does not silently fall back to closing balance.
12. Average-balance zero denominator produces no numeric result.
13. Canonical mapping returns unknown labels separately.
14. Multiple source labels mapping to one canonical metric are surfaced as conflicts rather than silently summed or overwritten.
15. Comparative analysis must not overlay companies with different currencies, reporting bases, source trust classes or fiscal periods.


## Product increment — All trends and Investment Intelligence

- Historical Trend Analysis now offers an **All Metrics** selection that renders separate charts for each available metric, preserving each metric's own unit and scale. Missing observations remain gaps; metrics without observations are omitted.
- Added an **Investment Intelligence** company-analysis section after Valuation. It synthesizes simple period-to-period financial signals (revenue direction, operating margin, liability burden and cash conversion) and distinguishes positive signals from items requiring investigation.
- The section explicitly withholds an investment opportunity conclusion until valuation, market-price, sector and qualitative-risk inputs exist. It does not issue buy/sell instructions or apply universal sector-independent scoring thresholds.
- The first increment is deterministic and data-grounded; AI-generated narrative, peer/sector normalization, valuation models and evidence-linked investment conditions remain future work.
