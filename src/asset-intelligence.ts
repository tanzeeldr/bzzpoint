export type AssetCalculationStatus = "calculated" | "missing_inputs" | "invalid_inputs" | "zero_denominator" | "unusual_base"

export type AssetCalculation<T extends Record<string, number | string | undefined> = Record<string, number | string | undefined>> = {
  status: AssetCalculationStatus
  values?: T
  explanation: string
}

const finite = (value: number | undefined): value is number => value !== undefined && Number.isFinite(value)
const nonNegative = (value: number | undefined): value is number => finite(value) && value >= 0
const missing = (values: Record<string, number | undefined>) => Object.keys(values).filter(key => !finite(values[key]))

export type CommodityBalanceInput = {
  production: number
  imports: number
  exports: number
  consumption: number
  openingInventory?: number
  reportedClosingInventory?: number
}

/** All quantities must use the same physical unit and reporting period. */
export function calculateCommodityBalance(input: CommodityBalanceInput): AssetCalculation<{
  totalSupply: number
  totalDisappearance: number
  impliedClosingInventory?: number
  reportedClosingInventory?: number
  inventoryReconciliationDifference?: number
}> {
  const required = { production: input.production, imports: input.imports, exports: input.exports, consumption: input.consumption }
  if (missing(required).length) return { status: "missing_inputs", explanation: `Missing finite inputs: ${missing(required).join(", ")}.` }
  if (Object.values(required).some(value => value < 0) || (input.openingInventory !== undefined && !nonNegative(input.openingInventory)) || (input.reportedClosingInventory !== undefined && !nonNegative(input.reportedClosingInventory))) {
    return { status: "invalid_inputs", explanation: "Commodity flows and inventory quantities cannot be negative." }
  }
  const totalSupply = input.production + input.imports
  const totalDisappearance = input.consumption + input.exports
  if (!Number.isFinite(totalSupply) || !Number.isFinite(totalDisappearance)) return { status: "invalid_inputs", explanation: "The supplied commodity flows overflow the supported numeric range." }
  const impliedClosingInventory = input.openingInventory === undefined ? undefined : input.openingInventory + totalSupply - totalDisappearance
  if (impliedClosingInventory !== undefined && (!Number.isFinite(impliedClosingInventory) || impliedClosingInventory < 0)) return { status: "invalid_inputs", explanation: "The supplied flows imply an invalid closing inventory; check units, period alignment and reported flows." }
  const inventoryReconciliationDifference = impliedClosingInventory !== undefined && input.reportedClosingInventory !== undefined
    ? input.reportedClosingInventory - impliedClosingInventory
    : undefined
  return {
    status: inventoryReconciliationDifference !== undefined && Math.abs(inventoryReconciliationDifference) > Math.max(1e-9, Math.abs(impliedClosingInventory!) * 0.01) ? "unusual_base" : "calculated",
    values: { totalSupply, totalDisappearance, impliedClosingInventory, reportedClosingInventory: input.reportedClosingInventory, inventoryReconciliationDifference },
    explanation: inventoryReconciliationDifference === undefined
      ? "Supply and disappearance are calculated from the supplied flows. Inventory reconciliation requires opening and reported closing inventory."
      : Math.abs(inventoryReconciliationDifference) > Math.max(1e-9, Math.abs(impliedClosingInventory!) * 0.01)
        ? "Reported closing inventory differs from the balance-implied amount by more than 1%; inspect timing, units, losses and source coverage."
        : "The reported closing inventory reconciles to the supplied flows within 1%."
  }
}

export function calculateInventoryCoverageDays(inventory?: number, annualConsumption?: number): AssetCalculation<{ coverageDays: number }> {
  if (!finite(inventory) || !finite(annualConsumption)) return { status: "missing_inputs", explanation: "Inventory and annual consumption are both required." }
  if (inventory < 0 || annualConsumption < 0) return { status: "invalid_inputs", explanation: "Inventory and annual consumption cannot be negative." }
  if (annualConsumption === 0) return { status: "zero_denominator", explanation: "Annual consumption is zero; inventory coverage is undefined." }
  const coverageDays = inventory / annualConsumption * 365
  if (!Number.isFinite(coverageDays)) return { status: "invalid_inputs", explanation: "The supplied inventory and consumption overflow the supported numeric range." }
  return { status: "calculated", values: { coverageDays }, explanation: "Inventory divided by annual consumption, multiplied by 365 days. Assumes the supplied annual consumption is representative." }
}

export function classifyFuturesCurve(nearbyPrice?: number, deferredPrice?: number): AssetCalculation<{ spread: number; spreadPercent: number; structure: "contango" | "backwardation" | "flat" }> {
  if (!finite(nearbyPrice) || !finite(deferredPrice)) return { status: "missing_inputs", explanation: "Nearby and deferred contract prices are required." }
  if (nearbyPrice < 0 || deferredPrice < 0) return { status: "invalid_inputs", explanation: "Contract prices cannot be negative." }
  if (nearbyPrice === 0) return { status: "zero_denominator", explanation: "A percentage curve spread cannot be calculated from a zero nearby price." }
  const spread = deferredPrice - nearbyPrice
  const spreadPercent = spread / nearbyPrice * 100
  if (!Number.isFinite(spreadPercent)) return { status: "invalid_inputs", explanation: "The supplied contract prices overflow the supported spread range." }
  const structure = spread > 0 ? "contango" : spread < 0 ? "backwardation" : "flat"
  return { status: "calculated", values: { spread, spreadPercent, structure }, explanation: structure === "contango" ? "Deferred contract is above the nearby contract; this is a curve shape, not by itself a forecast of spot returns." : structure === "backwardation" ? "Deferred contract is below the nearby contract; this is a curve shape, not by itself a forecast of spot returns." : "The two supplied contract prices are equal." }
}

export type TokenMetricsInput = {
  price: number
  circulatingSupply: number
  totalSupply?: number
  maximumSupply?: number
  annualNetEmissions?: number
  annualStakingRewards?: number
  stakedSupply?: number
}

export function calculateTokenMetrics(input: TokenMetricsInput): AssetCalculation<{
  marketCapitalization: number
  fullyDilutedValuation?: number
  circulatingShareOfTotalSupply?: number
  circulatingShareOfMaximumSupply?: number
  annualNetEmissionRate?: number
  stakingRewardRate?: number
}> {
  if (!finite(input.price) || !finite(input.circulatingSupply)) return { status: "missing_inputs", explanation: "A finite token price and circulating supply are required." }
  if (input.price < 0 || input.circulatingSupply < 0) return { status: "invalid_inputs", explanation: "Token price and circulating supply cannot be negative." }
  const optional = [input.totalSupply, input.maximumSupply, input.annualNetEmissions, input.annualStakingRewards, input.stakedSupply]
  if (optional.some(value => value !== undefined && !finite(value))) return { status: "invalid_inputs", explanation: "Optional token metrics must be finite when provided." }
  if (optional.some(value => value !== undefined && value < 0)) return { status: "invalid_inputs", explanation: "Supply, emissions and rewards cannot be negative." }
  if (input.totalSupply !== undefined && input.totalSupply < input.circulatingSupply) return { status: "invalid_inputs", explanation: "Total supply cannot be lower than circulating supply." }
  if (input.maximumSupply !== undefined && input.maximumSupply < input.circulatingSupply) return { status: "invalid_inputs", explanation: "Maximum supply cannot be lower than circulating supply." }
  if (input.totalSupply !== undefined && input.maximumSupply !== undefined && input.maximumSupply < input.totalSupply) return { status: "invalid_inputs", explanation: "Maximum supply cannot be lower than total supply." }
  if (input.stakedSupply !== undefined && input.stakedSupply > input.circulatingSupply) return { status: "invalid_inputs", explanation: "Staked supply cannot exceed circulating supply in this metric model." }
  if (input.stakedSupply === 0 && input.annualStakingRewards !== undefined && input.annualStakingRewards > 0) return { status: "zero_denominator", explanation: "Staking rewards are supplied but staked supply is zero." }
  const marketCapitalization = input.price * input.circulatingSupply
  const fullyDilutedValuation = input.maximumSupply === undefined ? undefined : input.price * input.maximumSupply
  const circulatingShareOfTotalSupply = input.totalSupply === undefined || input.totalSupply === 0 ? undefined : input.circulatingSupply / input.totalSupply * 100
  const circulatingShareOfMaximumSupply = input.maximumSupply === undefined || input.maximumSupply === 0 ? undefined : input.circulatingSupply / input.maximumSupply * 100
  const annualNetEmissionRate = input.annualNetEmissions === undefined || input.circulatingSupply === 0 ? undefined : input.annualNetEmissions / input.circulatingSupply * 100
  const stakingRewardRate = input.annualStakingRewards === undefined || input.stakedSupply === undefined || input.stakedSupply === 0 ? undefined : input.annualStakingRewards / input.stakedSupply * 100
  if (![marketCapitalization, fullyDilutedValuation, circulatingShareOfTotalSupply, circulatingShareOfMaximumSupply, annualNetEmissionRate, stakingRewardRate].every(value => value === undefined || Number.isFinite(value))) return { status: "invalid_inputs", explanation: "The supplied token inputs overflow the supported numeric range." }
  return { status: "calculated", values: { marketCapitalization, fullyDilutedValuation, circulatingShareOfTotalSupply, circulatingShareOfMaximumSupply, annualNetEmissionRate, stakingRewardRate }, explanation: "Supply and valuation metrics use the supplied price and supply definitions. Emission and staking rates are arithmetic ratios, not expected investment returns; token lockups, reward dilution and protocol risks are not modeled." }
}

export type PropertyMetricsInput = {
  purchasePrice: number
  monthlyPotentialRent: number
  units?: number
  occupancyRate: number
  annualOperatingExpenses: number
  annualDebtService?: number
  equityInvested?: number
}

export function calculatePropertyMetrics(input: PropertyMetricsInput): AssetCalculation<{
  potentialGrossRent: number
  effectiveGrossIncome: number
  netOperatingIncome: number
  grossRentalYield: number
  capitalizationRate: number
  debtServiceCoverageRatio?: number
  annualPreTaxCashFlow?: number
  cashOnCashReturn?: number
}> {
  const units = input.units ?? 1
  const required = { purchasePrice: input.purchasePrice, monthlyPotentialRent: input.monthlyPotentialRent, units, occupancyRate: input.occupancyRate, annualOperatingExpenses: input.annualOperatingExpenses }
  if (missing(required).length) return { status: "missing_inputs", explanation: `Missing finite inputs: ${missing(required).join(", ")}.` }
  if (Object.values(required).some(value => value < 0) || input.occupancyRate > 1) return { status: "invalid_inputs", explanation: "Prices, rent, units and expenses must be non-negative; occupancy must be between 0 and 1." }
  if (input.purchasePrice === 0) return { status: "zero_denominator", explanation: "Purchase price is zero; rental yields and capitalization rate are undefined." }
  if (input.annualDebtService !== undefined && !nonNegative(input.annualDebtService) || input.equityInvested !== undefined && !nonNegative(input.equityInvested)) return { status: "invalid_inputs", explanation: "Debt service and equity invested must be finite and non-negative." }
  const potentialGrossRent = input.monthlyPotentialRent * units * 12
  const effectiveGrossIncome = potentialGrossRent * input.occupancyRate
  const netOperatingIncome = effectiveGrossIncome - input.annualOperatingExpenses
  const grossRentalYield = potentialGrossRent / input.purchasePrice * 100
  const capitalizationRate = netOperatingIncome / input.purchasePrice * 100
  if (![potentialGrossRent, effectiveGrossIncome, netOperatingIncome, grossRentalYield, capitalizationRate].every(Number.isFinite)) return { status: "invalid_inputs", explanation: "The supplied property inputs overflow the supported numeric range." }
  if (input.annualDebtService === 0) return { status: "zero_denominator", values: { potentialGrossRent, effectiveGrossIncome, netOperatingIncome, grossRentalYield, capitalizationRate }, explanation: "Annual debt service is zero, so DSCR is undefined. Unlevered property metrics remain available." }
  const debtServiceCoverageRatio = input.annualDebtService === undefined ? undefined : netOperatingIncome / input.annualDebtService
  const annualPreTaxCashFlow = input.annualDebtService === undefined ? undefined : netOperatingIncome - input.annualDebtService
  if (input.equityInvested === 0 && annualPreTaxCashFlow !== undefined) return { status: "zero_denominator", values: { potentialGrossRent, effectiveGrossIncome, netOperatingIncome, grossRentalYield, capitalizationRate, debtServiceCoverageRatio, annualPreTaxCashFlow }, explanation: "Equity invested is zero, so cash-on-cash return is undefined. Other property metrics remain available." }
  const cashOnCashReturn = input.equityInvested === undefined || annualPreTaxCashFlow === undefined ? undefined : annualPreTaxCashFlow / input.equityInvested * 100
  if ([debtServiceCoverageRatio, annualPreTaxCashFlow, cashOnCashReturn].some(value => value !== undefined && !Number.isFinite(value))) return { status: "invalid_inputs", explanation: "The supplied property inputs overflow the supported numeric range." }
  return { status: "calculated", values: { potentialGrossRent, effectiveGrossIncome, netOperatingIncome, grossRentalYield, capitalizationRate, debtServiceCoverageRatio, annualPreTaxCashFlow, cashOnCashReturn }, explanation: "Gross rent assumes all units achieve potential rent for 12 months. Effective income applies the supplied occupancy rate; NOI subtracts supplied operating expenses but excludes financing, income tax, capital reserves and transaction costs. Cap rate uses purchase price, not an appraisal." }
}
