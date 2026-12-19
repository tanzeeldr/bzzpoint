import test from "node:test"
import assert from "node:assert/strict"
import { calculateCommodityBalance, calculateInventoryCoverageDays, classifyFuturesCurve, calculateTokenMetrics, calculatePropertyMetrics } from "../src/asset-intelligence.ts"

test("commodity balance calculates supply, disappearance and inventory reconciliation", () => {
  const result = calculateCommodityBalance({ production: 120, imports: 30, exports: 20, consumption: 100, openingInventory: 10, reportedClosingInventory: 40 })
  assert.equal(result.status, "calculated")
  assert.deepEqual(result.values, { totalSupply: 150, totalDisappearance: 120, impliedClosingInventory: 40, reportedClosingInventory: 40, inventoryReconciliationDifference: 0 })
})

test("commodity balance flags material reconciliation gaps and rejects negative implied stocks", () => {
  assert.equal(calculateCommodityBalance({ production: 120, imports: 30, exports: 20, consumption: 100, openingInventory: 10, reportedClosingInventory: 55 }).status, "unusual_base")
  assert.equal(calculateCommodityBalance({ production: 10, imports: 0, exports: 20, consumption: 0, openingInventory: 0 }).status, "invalid_inputs")
  assert.equal(calculateCommodityBalance({ production: -1, imports: 0, exports: 0, consumption: 0 }).status, "invalid_inputs")
  assert.equal(calculateCommodityBalance({ production: Number.MAX_VALUE, imports: Number.MAX_VALUE, exports: 0, consumption: 0 }).status, "invalid_inputs")
  assert.equal(calculateCommodityBalance({ production: 10, imports: 0, exports: 0, consumption: 0 }).status, "calculated")
})

test("commodity inventory coverage requires non-zero annual consumption", () => {
  assert.equal(calculateInventoryCoverageDays(50, 365).values?.coverageDays, 50)
  assert.equal(calculateInventoryCoverageDays(50, 0).status, "zero_denominator")
  assert.equal(calculateInventoryCoverageDays(undefined, 10).status, "missing_inputs")
  assert.equal(calculateInventoryCoverageDays(-1, 10).status, "invalid_inputs")
})

test("futures curve classification distinguishes contango, backwardation and flat curves", () => {
  assert.equal(classifyFuturesCurve(100, 105).values?.structure, "contango")
  assert.equal(classifyFuturesCurve(100, 95).values?.structure, "backwardation")
  assert.equal(classifyFuturesCurve(100, 100).values?.structure, "flat")
  assert.equal(classifyFuturesCurve(0, 10).status, "zero_denominator")
  assert.equal(classifyFuturesCurve(-1, 10).status, "invalid_inputs")
  assert.equal(classifyFuturesCurve(Number.MIN_VALUE, Number.MAX_VALUE).status, "invalid_inputs")
})

test("token metrics calculate market cap, FDV, supply shares and rates", () => {
  const result = calculateTokenMetrics({ price: 2, circulatingSupply: 40, totalSupply: 80, maximumSupply: 100, annualNetEmissions: 4, annualStakingRewards: 3, stakedSupply: 30 })
  assert.equal(result.status, "calculated")
  assert.deepEqual(result.values, { marketCapitalization: 80, fullyDilutedValuation: 200, circulatingShareOfTotalSupply: 50, circulatingShareOfMaximumSupply: 40, annualNetEmissionRate: 10, stakingRewardRate: 10 })
})

test("token metrics reject inconsistent supplies and avoid undefined denominator coercion", () => {
  assert.equal(calculateTokenMetrics({ price: 2, circulatingSupply: 100, totalSupply: 90 }).status, "invalid_inputs")
  assert.equal(calculateTokenMetrics({ price: 2, circulatingSupply: 100, maximumSupply: 90 }).status, "invalid_inputs")
  assert.equal(calculateTokenMetrics({ price: 2, circulatingSupply: 10, annualStakingRewards: 2, stakedSupply: 0 }).status, "zero_denominator")
  assert.equal(calculateTokenMetrics({ price: 2, circulatingSupply: 0, totalSupply: 0 }).values?.marketCapitalization, 0)
  assert.equal(calculateTokenMetrics({ price: -1, circulatingSupply: 10 }).status, "invalid_inputs")
  assert.equal(calculateTokenMetrics({ price: Number.MAX_VALUE, circulatingSupply: 2 }).status, "invalid_inputs")
})

test("property metrics calculate NOI, yields, DSCR and cash-on-cash return", () => {
  const result = calculatePropertyMetrics({ purchasePrice: 1_000_000, monthlyPotentialRent: 10_000, units: 2, occupancyRate: 0.9, annualOperatingExpenses: 30_000, annualDebtService: 50_000, equityInvested: 400_000 })
  assert.equal(result.status, "calculated")
  assert.deepEqual(result.values, { potentialGrossRent: 240_000, effectiveGrossIncome: 216_000, netOperatingIncome: 186_000, grossRentalYield: 24, capitalizationRate: 18.6, debtServiceCoverageRatio: 3.72, annualPreTaxCashFlow: 136_000, cashOnCashReturn: 34 })
})

test("property metrics enforce occupancy and explain zero denominators", () => {
  assert.equal(calculatePropertyMetrics({ purchasePrice: 100, monthlyPotentialRent: 1, occupancyRate: 1.1, annualOperatingExpenses: 0 }).status, "invalid_inputs")
  assert.equal(calculatePropertyMetrics({ purchasePrice: 0, monthlyPotentialRent: 1, occupancyRate: 1, annualOperatingExpenses: 0 }).status, "zero_denominator")
  const noDebt = calculatePropertyMetrics({ purchasePrice: 100, monthlyPotentialRent: 1, occupancyRate: 1, annualOperatingExpenses: 0, annualDebtService: 0 })
  assert.equal(noDebt.status, "zero_denominator")
  assert.equal(noDebt.values?.netOperatingIncome, 12)
  assert.equal(calculatePropertyMetrics({ purchasePrice: 100, monthlyPotentialRent: 1, occupancyRate: 1, annualOperatingExpenses: 0, annualDebtService: 1, equityInvested: 0 }).status, "zero_denominator")
  assert.equal(calculatePropertyMetrics({ purchasePrice: 100, monthlyPotentialRent: 1, occupancyRate: 1, annualOperatingExpenses: -1 }).status, "invalid_inputs")
})
