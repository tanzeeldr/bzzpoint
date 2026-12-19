# Multi-asset research workbench — first UI increment

The Commodities, Digital Assets and Real Estate navigation entries now open interactive calculators backed by `src/asset-intelligence.ts`.

## Commodity workbench
Users can enter production, imports, exports, consumption, optional opening and reported closing inventory, annual consumption and nearby/deferred futures prices. It returns the physical-market balance, optional inventory reconciliation, inventory coverage and futures-curve classification.

Inventory coverage is calculated only when both reported closing inventory and annual consumption are supplied. The balance requires all four core flows. Inputs must share a physical unit and aligned period.

## Digital-asset workbench
Users can enter token price, circulating supply and optional total supply, maximum supply, annual net emissions, annual staking rewards and staked supply. The workbench returns market capitalization, FDV and the supported supply/emission/staking ratios. It does not fetch prices or infer supply schedules.

## Real-estate workbench
Users can enter purchase price, monthly potential rent, units, occupancy, annual operating expenses and optional annual debt service/equity invested. The workbench returns potential rent, effective gross income, NOI, gross yield, cap rate, DSCR, pre-tax cash flow and cash-on-cash return where denominators are available.

## Shared boundaries
- Values are entered by the user; no live feeds, currency conversion, source verification or persistence is implied.
- A currency/physical-unit label is display context only.
- Blank optional fields remain unavailable rather than being silently coerced to zero.
- Results are deterministic calculations, not investment recommendations.
- Asset-specific data ingestion, source-linked records, historical series, scenarios, valuation comparables and portfolio integration remain outstanding.
