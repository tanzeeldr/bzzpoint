export type CalculationStatus = "calculated" | "missing_inputs" | "zero_denominator" | "invalid_inputs" | "unusual_base"
export type RatioDefinition = {
  code: string
  name: string
  group: string
  inputs: string[]
  unit: string
  expression: string
  interpretation: string
  calculate: (...values: number[]) => number
}
export type CalculationResult = {
  code: string
  name: string
  status: CalculationStatus
  value?: number
  unit: string
  expression: string
  inputs: Record<string, number>
  missingInputs: string[]
  explanation: string
}

const safeDivide = (numerator: number, denominator: number) => numerator / denominator
const percent = (numerator: number, denominator: number) => numerator / denominator * 100

export const financialRatios: RatioDefinition[] = [
  { code: "current_ratio", name: "Current Ratio", group: "Liquidity", inputs: ["Current Assets", "Current Liabilities"], unit: "×", expression: "Current assets ÷ current liabilities", interpretation: "Short-term asset coverage of current liabilities.", calculate: safeDivide },
  { code: "quick_ratio", name: "Quick Ratio", group: "Liquidity", inputs: ["Current Assets", "Inventory", "Current Liabilities"], unit: "×", expression: "(Current assets − inventory) ÷ current liabilities", interpretation: "Short-term coverage excluding inventory.", calculate: (a, i, l) => (a - i) / l },
  { code: "cash_ratio", name: "Cash Ratio", group: "Liquidity", inputs: ["Cash", "Current Liabilities"], unit: "×", expression: "Cash ÷ current liabilities", interpretation: "Immediate coverage using disclosed cash.", calculate: safeDivide },
  { code: "gross_margin", name: "Gross Profit Margin", group: "Profitability", inputs: ["Gross Profit", "Revenue"], unit: "%", expression: "Gross profit ÷ revenue × 100", interpretation: "Revenue remaining after cost of sales.", calculate: percent },
  { code: "operating_margin", name: "Operating Profit Margin", group: "Profitability", inputs: ["Operating Profit", "Revenue"], unit: "%", expression: "Operating profit ÷ revenue × 100", interpretation: "Operating profit as a share of revenue.", calculate: percent },
  { code: "net_margin", name: "Net Profit Margin", group: "Profitability", inputs: ["Net Profit", "Revenue"], unit: "%", expression: "Net profit ÷ revenue × 100", interpretation: "Net income retained from each unit of revenue.", calculate: percent },
  { code: "roe", name: "Return on Equity", group: "Returns", inputs: ["Net Profit", "Equity"], unit: "%", expression: "Net profit ÷ closing equity × 100", interpretation: "Uses closing equity because average equity is not yet consistently available.", calculate: percent },
  { code: "roa", name: "Return on Assets", group: "Returns", inputs: ["Net Profit", "Total Assets"], unit: "%", expression: "Net profit ÷ closing total assets × 100", interpretation: "Uses closing assets; average assets are preferable when opening balances are available.", calculate: percent },
  { code: "roic", name: "Return on Invested Capital", group: "Returns", inputs: ["After-tax Operating Profit", "Debt", "Equity", "Cash"], unit: "%", expression: "After-tax operating profit ÷ (debt + equity − cash) × 100", interpretation: "Requires a separately disclosed after-tax operating profit and closing invested capital inputs.", calculate: (p, d, e, c) => percent(p, d + e - c) },
  { code: "debt_equity", name: "Debt-to-Equity", group: "Solvency", inputs: ["Debt", "Equity"], unit: "×", expression: "Debt ÷ equity", interpretation: "Financial debt relative to shareholder equity.", calculate: safeDivide },
  { code: "debt_ratio", name: "Debt Ratio", group: "Solvency", inputs: ["Total Liabilities", "Total Assets"], unit: "%", expression: "Total liabilities ÷ total assets × 100", interpretation: "Share of assets funded by liabilities.", calculate: percent },
  { code: "interest_coverage", name: "Interest Coverage", group: "Solvency", inputs: ["Operating Profit", "Interest Expense"], unit: "×", expression: "Operating profit ÷ interest expense", interpretation: "Operating profit available relative to interest expense.", calculate: safeDivide },
  { code: "asset_turnover", name: "Asset Turnover", group: "Efficiency", inputs: ["Revenue", "Total Assets"], unit: "×", expression: "Revenue ÷ closing total assets", interpretation: "Revenue generated per unit of closing assets.", calculate: safeDivide },
  { code: "inventory_turnover", name: "Inventory Turnover", group: "Efficiency", inputs: ["Cost of Sales", "Inventory"], unit: "×", expression: "Cost of sales ÷ closing inventory", interpretation: "Cost of sales relative to closing inventory.", calculate: safeDivide },
  { code: "receivables_turnover", name: "Receivables Turnover", group: "Efficiency", inputs: ["Revenue", "Receivables"], unit: "×", expression: "Revenue ÷ closing receivables", interpretation: "Uses revenue as a proxy when credit sales are not disclosed.", calculate: safeDivide },
  { code: "ocf_ratio", name: "Operating Cash Flow Ratio", group: "Cash Flow", inputs: ["Operating Cash Flow", "Current Liabilities"], unit: "×", expression: "Operating cash flow ÷ current liabilities", interpretation: "Operating cash flow relative to current liabilities.", calculate: safeDivide },
  { code: "free_cash_flow", name: "Free Cash Flow", group: "Cash Flow", inputs: ["Operating Cash Flow", "Capital Expenditure"], unit: "m", expression: "Operating cash flow − absolute capital expenditure", interpretation: "Operating cash remaining after capital expenditure.", calculate: (ocf, capex) => ocf - Math.abs(capex) },
]

export type RatioCalculationDefinition = Pick<RatioDefinition, "name" | "inputs" | "unit" | "expression" | "interpretation" | "calculate"> & Partial<Pick<RatioDefinition, "code">>

export function calculateRatio(definition: RatioCalculationDefinition, figures?: Record<string, number>): CalculationResult {
  const missingInputs = definition.inputs.filter(key => figures?.[key] === undefined || !Number.isFinite(figures[key]))
  const inputs = Object.fromEntries(definition.inputs.filter(key => figures?.[key] !== undefined && Number.isFinite(figures[key])).map(key => [key, figures![key]]))
  const base = { code: definition.code ?? definition.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""), name: definition.name, unit: definition.unit, expression: definition.expression, inputs, missingInputs }
  if (!figures || missingInputs.length) return { ...base, status: "missing_inputs", explanation: `Missing or invalid inputs: ${missingInputs.join(", ")}.` }
  const denominator = definition.code === "quick_ratio" ? figures["Current Liabilities"] : definition.code === "roic" ? figures.Debt + figures.Equity - figures.Cash : definition.inputs.length > 1 && definition.code !== "free_cash_flow" ? figures[definition.inputs.at(-1)!] : undefined
  if (denominator === 0) return { ...base, status: "zero_denominator", explanation: "The denominator is zero; this metric is not mathematically defined." }
  const value = definition.calculate(...definition.inputs.map(key => figures[key]))
  if (!Number.isFinite(value)) return { ...base, status: "invalid_inputs", explanation: "The supplied inputs do not produce a finite result." }
  const negativeBase = denominator !== undefined && denominator < 0
  return { ...base, status: negativeBase ? "unusual_base" : "calculated", value, explanation: negativeBase ? "Calculated using a negative denominator. Interpret cautiously and inspect the underlying disclosure." : definition.interpretation }
}

export function calculateGrowth(current?: number, prior?: number) {
  if (current === undefined || prior === undefined || !Number.isFinite(current) || !Number.isFinite(prior)) return { status: "missing_inputs" as const }
  if (prior === 0) return { status: "zero_base" as const }
  const value = (current / prior - 1) * 100
  if (!Number.isFinite(value)) return { status: "invalid_inputs" as const }
  return { status: prior < 0 ? "unusual_base" as const : "calculated" as const, value }
}

export function calculateCagr(first?: number, last?: number, periods = 0) {
  if (first === undefined || last === undefined || !Number.isFinite(first) || !Number.isFinite(last) || periods <= 0) return { status: "missing_inputs" as const }
  if (first <= 0 || last < 0) return { status: "non_positive_base" as const }
  const value = (Math.pow(last / first, 1 / periods) - 1) * 100
  return Number.isFinite(value) ? { status: "calculated" as const, value } : { status: "invalid_inputs" as const }
}

export type AverageBalanceResult = {
  status: "calculated" | "missing_inputs" | "invalid_inputs" | "zero_denominator" | "unusual_base"
  value?: number
  averageBalance?: number
  openingBalance?: number
  closingBalance?: number
  explanation: string
}

/** Return on an average balance: numerator ÷ ((opening + closing) / 2) × 100. */
export function calculateReturnOnAverageBalance(
  numerator?: number,
  openingBalance?: number,
  closingBalance?: number,
): AverageBalanceResult {
  if ([numerator, openingBalance, closingBalance].some(value => value === undefined)) {
    return { status: "missing_inputs", explanation: "Opening and closing balances plus the numerator are required. Closing-balance substitution is intentionally not performed." }
  }
  if (![numerator, openingBalance, closingBalance].every(value => Number.isFinite(value))) {
    return { status: "invalid_inputs", explanation: "All inputs must be finite numbers." }
  }
  const averageBalance = (openingBalance! + closingBalance!) / 2
  if (!Number.isFinite(averageBalance)) return { status: "invalid_inputs", explanation: "The average balance is not finite." }
  if (averageBalance === 0) return { status: "zero_denominator", averageBalance, openingBalance, closingBalance, explanation: "Average balance is zero; the return ratio is undefined." }
  const value = numerator! / averageBalance * 100
  if (!Number.isFinite(value)) return { status: "invalid_inputs", averageBalance, openingBalance, closingBalance, explanation: "The supplied values do not produce a finite return." }
  return {
    status: averageBalance < 0 ? "unusual_base" : "calculated",
    value,
    averageBalance,
    openingBalance,
    closingBalance,
    explanation: averageBalance < 0
      ? "Calculated on a negative average balance. Interpret cautiously."
      : "Calculated using the average of opening and closing balances.",
  }
}

/** Compare only observations that share a period end, currency and accounting basis. */
export function comparisonCompatibility(companies: { currency: string; basis: string; period?: string; example?: number }[]) {
  const currencies = new Set(companies.map(company => company.currency.trim().toUpperCase()))
  const bases = new Set(companies.map(company => company.basis.trim().toLowerCase()))
  const periods = new Set(companies.map(company => company.period ?? "unspecified"))
  const previewMixed = companies.some(company => company.example !== undefined) && companies.some(company => company.example === undefined)
  return {
    comparable: currencies.size <= 1 && bases.size <= 1 && periods.size <= 1 && !previewMixed,
    mixedCurrency: currencies.size > 1,
    mixedBasis: bases.size > 1,
    mixedPeriod: periods.size > 1,
    mixedPreview: previewMixed,
  }
}

export const canonicalFinancialAliases: Record<string, string[]> = {
  "Revenue": ["revenue", "net sales", "sales revenue", "turnover", "total income from operations"],
  "Cost of Sales": ["cost of sales", "cost of goods sold", "cost of revenue", "direct costs"],
  "Gross Profit": ["gross profit", "gross income"],
  "Operating Profit": ["operating profit", "operating income", "profit from operations", "ebit"],
  "Net Profit": ["net profit", "profit after tax", "profit for the year", "net income", "profit attributable to owners"],
  "Cash": ["cash", "cash and cash equivalents", "cash equivalents"],
  "Receivables": ["trade receivables", "trade and other receivables", "accounts receivable", "receivables"],
  "Inventory": ["inventory", "inventories", "stock"],
  "Current Assets": ["current assets", "total current assets"],
  "Total Assets": ["total assets", "assets total"],
  "Current Liabilities": ["current liabilities", "total current liabilities"],
  "Total Liabilities": ["total liabilities", "liabilities total"],
  "Debt": ["borrowings", "total borrowings", "interest-bearing debt", "financial debt", "loans and borrowings"],
  "Equity": ["total equity", "shareholders equity", "shareholders' equity", "total shareholders funds", "equity attributable to owners"],
  "Operating Cash Flow": ["net cash from operating activities", "cash generated from operations", "operating cash flow", "net cash generated from operating activities"],
  "Capital Expenditure": ["capital expenditure", "additions to property plant and equipment", "purchase of property plant and equipment", "purchase of fixed assets"],
  "Interest Expense": ["finance costs", "finance cost", "interest expense", "borrowing costs"],
}

const normalizeFinancialLabel = (label: string) =>
  label.toLowerCase().normalize("NFKC").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim().replace(/\\s+/g, " ")

export function standardizeFinancialFigures(source: Record<string, number>) {
  const aliases = new Map<string, string>()
  for (const [canonical, names] of Object.entries(canonicalFinancialAliases)) {
    aliases.set(normalizeFinancialLabel(canonical), canonical)
    for (const name of names) aliases.set(normalizeFinancialLabel(name), canonical)
  }
  const figures: Record<string, number> = {}
  const unmapped: string[] = []
  const conflicts: { canonical: string; sourceLabels: string[] }[] = []
  const sources: Record<string, string[]> = {}
  for (const [label, value] of Object.entries(source)) {
    if (!Number.isFinite(value)) {
      unmapped.push(label)
      continue
    }
    const canonical = aliases.get(normalizeFinancialLabel(label))
    if (!canonical) {
      unmapped.push(label)
      continue
    }
    sources[canonical] = [...(sources[canonical] ?? []), label]
    if (figures[canonical] === undefined) figures[canonical] = value
  }
  for (const [canonical, sourceLabels] of Object.entries(sources)) {
    if (sourceLabels.length > 1) conflicts.push({ canonical, sourceLabels })
  }
  return { figures, unmapped, conflicts }
}
