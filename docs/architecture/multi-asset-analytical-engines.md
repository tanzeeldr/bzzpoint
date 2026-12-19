# Multi-asset analytical engine foundations

This increment adds deterministic, provider-independent calculation primitives for the three approved expansion asset classes. It does not claim live market-data coverage or provide investment recommendations.

## Commodities
- Supply and disappearance balance: production + imports versus consumption + exports.
- Inventory reconciliation against opening and reported closing stocks.
- Inventory coverage in days from annual consumption.
- Nearby/deferred futures-curve classification (contango, backwardation or flat).

All quantities must use the same physical unit and aligned reporting period. Reconciliation differences are flagged for investigation rather than silently forced to zero. Futures curve shape is not treated as a spot-price forecast.

## Digital assets
- Market capitalization from price × circulating supply.
- Fully diluted valuation from price × maximum supply, when supplied.
- Circulating supply shares of total and maximum supply.
- Annual net emission rate and arithmetic staking reward rate when their denominators are available.

The model does not infer missing supply definitions, token unlock schedules, validator costs, slashing risk, lockup periods or expected investor returns. A staking reward ratio is not a risk-adjusted yield.

## Real estate
- Potential gross rent, occupancy-adjusted effective gross income and NOI.
- Gross rental yield and capitalization rate.
- DSCR and pre-tax cash flow after debt service.
- Cash-on-cash return when equity invested is supplied.

NOI excludes financing, income taxes, capital reserves and transaction costs. The capitalization rate uses the supplied purchase price, not an independently verified appraisal. Inputs must use consistent currency and period conventions.

## Boundaries
These are calculation primitives only. Asset-specific data ingestion, source provenance, currency/date normalization, user-facing workflows, scenario models, valuation comparables and portfolio integration remain separate implementation work. No live prices or third-party provider claims are introduced.
