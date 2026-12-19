# BizPoint — Multi-Asset Product Scope

**Decision status:** Approved product direction, December 2026  
**Implementation status:** Navigation and Coming Soon placeholders only; Companies remains the sole active asset-research module.

## Product positioning

BizPoint is a multi-asset investment research platform. It helps researchers investigate assets using the evidence, data structures, analytical methods and risk frameworks appropriate to each asset class.

The four asset classes are intentionally separate research domains:

1. **Companies** — public listed companies and their disclosed financial and operating information.
2. **Commodities** — physical commodity markets and instruments, including supply, demand, production, consumption, inventories, trade flows, futures structures and price drivers.
3. **Digital Assets** — cryptoassets, tokens and blockchain networks, including tokenomics, on-chain activity, adoption, liquidity, protocol economics, governance and risk.
4. **Real Estate** — property assets and real-estate markets, including location, rental income, occupancy, operating expenses, net operating income, capitalization rates, comparables, financing and valuation.

## Product and navigation decision

All four modules appear under one sidebar group: **Asset Research**.

- Companies — Active
- Commodities — Coming Soon
- Digital Assets — Coming Soon
- Real Estate — Coming Soon

The three future modules must open informative Coming Soon pages, not dead links. The pages describe intended research capabilities and clearly state that analysis is not available yet. They must not display fabricated market data, sample investment recommendations or imply that the modules are operational.

Existing research tools (financial analysis, comparative analysis, notes and investment thesis) remain in a separate Research Tools group. Workspace navigation retains Home and My Research. Methodologies and Settings remain under Resources.

## Domain separation

Each asset class owns its domain-specific:
- Core entities and data model.
- Data-source integrations and provenance.
- Ingestion and normalization pipeline.
- Validation, quality and review rules.
- Metrics, calculations and analytical models.
- Benchmarking and risk framework.
- Domain-specific research views and exports.

Do not force all asset classes into company-centric tables, financial-statement schemas or company valuation logic. Shared platform services may be reused, but asset-specific meaning and logic must remain isolated.

## Shared platform foundation

The following remain global platform capabilities:
- User identity and authentication.
- Projects and project membership/access.
- Saved research and workspace navigation.
- Evidence and source provenance primitives where semantics are common.
- Audit and activity infrastructure.
- Common UI, permissions and platform settings.

Projects and Saved Research are global concepts, with asset-specific research workspaces and records contained within the relevant domain. A project may eventually organize research across more than one asset class without merging their underlying data models.

## Delivery sequence

1. **Companies first:** complete and validate the existing company research experience. Do not interrupt its current delivery to build the other asset engines.
2. **Commodities:** define its research methodology, source strategy, domain model and analytical requirements before implementation.
3. **Digital Assets:** define token/network coverage, on-chain source strategy, tokenomics and risk methodology before implementation.
4. **Real Estate:** define property-level and market-level research requirements, geographic coverage, source strategy and valuation methodology before implementation.

The order of future modules may be revisited after Companies is complete, but no additional module is to be implemented in parallel by default.

## Current implementation boundary

This navigation update does not create database tables, ingestion pipelines, integrations, valuation models or investment analytics for Commodities, Digital Assets or Real Estate. It is a product-information-architecture and positioning change only. The existing Companies functionality and data model remain the active implementation focus.

## Product language

Recommended positioning: **One platform. Four asset classes. Independent investment intelligence.**

Use “Coming Soon” for the three inactive modules. Avoid claims that the platform currently supports their research or investment analysis.
