import { useState } from "react"
import { calculateCommodityBalance, calculateInventoryCoverageDays, classifyFuturesCurve, calculateTokenMetrics, calculatePropertyMetrics } from "./asset-intelligence"
import type { AssetCalculation } from "./asset-intelligence"
import { badge, card, Field, Heading, Icon, input, Section } from "./research-ui"

type AssetKind = "commodities" | "digital-assets" | "real-estate"
type Result = { title: string; result: AssetCalculation<any> }

const definitions: Record<AssetKind, { title: string; description: string; inputs: { key: string; label: string; hint?: string }[] }> = {
  commodities: {
    title: "Commodities",
    description: "Build a simple physical-market balance, inventory coverage estimate and futures-curve snapshot from aligned source data.",
    inputs: [
      { key: "production", label: "Production", hint: "Physical units for the selected period" },
      { key: "imports", label: "Imports", hint: "Same physical unit and period" },
      { key: "exports", label: "Exports" },
      { key: "consumption", label: "Consumption / disappearance" },
      { key: "openingInventory", label: "Opening inventory (optional)" },
      { key: "reportedClosingInventory", label: "Reported closing inventory (optional)" },
      { key: "annualConsumption", label: "Annual consumption for coverage (optional)" },
      { key: "nearbyPrice", label: "Nearby futures price (optional)" },
      { key: "deferredPrice", label: "Deferred futures price (optional)" },
    ],
  },
  "digital-assets": {
    title: "Digital Assets",
    description: "Calculate market capitalization, fully diluted valuation, circulating supply shares, annual net emissions and an arithmetic staking reward rate.",
    inputs: [
      { key: "price", label: "Token price" },
      { key: "circulatingSupply", label: "Circulating supply" },
      { key: "totalSupply", label: "Total supply (optional)" },
      { key: "maximumSupply", label: "Maximum supply (optional)" },
      { key: "annualNetEmissions", label: "Annual net emissions (optional)" },
      { key: "annualStakingRewards", label: "Annual staking rewards (optional)" },
      { key: "stakedSupply", label: "Staked supply (optional)" },
    ],
  },
  "real-estate": {
    title: "Real Estate",
    description: "Estimate rental income, net operating income, capitalization rate, debt-service coverage and cash-on-cash return from property-level assumptions.",
    inputs: [
      { key: "purchasePrice", label: "Purchase price" },
      { key: "monthlyPotentialRent", label: "Monthly potential rent per unit" },
      { key: "units", label: "Number of units (optional; defaults to 1)" },
      { key: "occupancyRate", label: "Occupancy rate (%)", hint: "Enter 0 to 100" },
      { key: "annualOperatingExpenses", label: "Annual operating expenses" },
      { key: "annualDebtService", label: "Annual debt service (optional)" },
      { key: "equityInvested", label: "Equity invested (optional)" },
    ],
  },
}

const metricLabels: Record<string, string> = {
  totalSupply: "Total supply", totalDisappearance: "Total disappearance", impliedClosingInventory: "Implied closing inventory",
  reportedClosingInventory: "Reported closing inventory", inventoryReconciliationDifference: "Inventory reconciliation difference",
  coverageDays: "Inventory coverage (days)", spread: "Deferred less nearby price", spreadPercent: "Curve spread (%)", structure: "Curve structure",
  marketCapitalization: "Market capitalization", fullyDilutedValuation: "Fully diluted valuation",
  circulatingShareOfTotalSupply: "Circulating / total supply (%)", circulatingShareOfMaximumSupply: "Circulating / maximum supply (%)",
  annualNetEmissionRate: "Annual net emission rate (%)", stakingRewardRate: "Arithmetic staking reward rate (%)",
  potentialGrossRent: "Potential gross rent (annual)", effectiveGrossIncome: "Effective gross income (annual)",
  netOperatingIncome: "Net operating income (NOI)", grossRentalYield: "Gross rental yield (%)",
  capitalizationRate: "Capitalization rate (%)", debtServiceCoverageRatio: "Debt-service coverage ratio (×)",
  annualPreTaxCashFlow: "Annual pre-tax cash flow", cashOnCashReturn: "Cash-on-cash return (%)",
}

const number = (values: Record<string, string>, key: string) => values[key]?.trim() ? Number(values[key]) : undefined
const format = (value: number | string) => typeof value === "string" ? value : new Intl.NumberFormat("en", { maximumFractionDigits: 4 }).format(value)

function ResultCard({ item }: { item: Result }) {
  return <section className="rounded-xl border border-line bg-white p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">{item.title}</h3>
      <span className={badge}>{item.result.status.replaceAll("_", " ")}</span>
    </div>
    <p className="mt-2 text-sm leading-relaxed text-muted">{item.result.explanation}</p>
    {item.result.values && <dl className="mt-3 grid gap-2 sm:grid-cols-2">
      {Object.entries(item.result.values).filter((entry): entry is [string, number | string] => entry[1] !== undefined).map(([key, value]) =>
        <div key={key} className="rounded-lg bg-canvas p-3">
          <dt className="text-xs text-muted">{metricLabels[key] ?? key}</dt>
          <dd className="mt-1 break-words text-base font-semibold tabular-nums">{format(value)}</dd>
        </div>
      )}
    </dl>}
  </section>
}

export function AssetWorkbench({ asset }: { asset: AssetKind }) {
  const definition = definitions[asset]
  const [values, setValues] = useState<Record<string, string>>({})
  const [results, setResults] = useState<Result[]>([])
  const [unit, setUnit] = useState("")

  function calculate() {
    if (asset === "commodities") {
      const balance = calculateCommodityBalance({
        production: number(values, "production") as number,
        imports: number(values, "imports") as number,
        exports: number(values, "exports") as number,
        consumption: number(values, "consumption") as number,
        openingInventory: number(values, "openingInventory"),
        reportedClosingInventory: number(values, "reportedClosingInventory"),
      })
      const next: Result[] = [{ title: "Physical-market balance", result: balance }]
      const annualConsumption = number(values, "annualConsumption")
      if (number(values, "annualConsumption") !== undefined || number(values, "reportedClosingInventory") !== undefined) {
        next.push({ title: "Inventory coverage", result: calculateInventoryCoverageDays(number(values, "reportedClosingInventory"), annualConsumption) })
      }
      if (number(values, "nearbyPrice") !== undefined || number(values, "deferredPrice") !== undefined) {
        next.push({ title: "Futures curve", result: classifyFuturesCurve(number(values, "nearbyPrice"), number(values, "deferredPrice")) })
      }
      setResults(next)
    } else if (asset === "digital-assets") {
      setResults([{ title: "Token metrics", result: calculateTokenMetrics({
        price: number(values, "price") as number,
        circulatingSupply: number(values, "circulatingSupply") as number,
        totalSupply: number(values, "totalSupply"),
        maximumSupply: number(values, "maximumSupply"),
        annualNetEmissions: number(values, "annualNetEmissions"),
        annualStakingRewards: number(values, "annualStakingRewards"),
        stakedSupply: number(values, "stakedSupply"),
      }) }])
    } else {
      const occupancy = number(values, "occupancyRate")
      setResults([{ title: "Property operating metrics", result: calculatePropertyMetrics({
        purchasePrice: number(values, "purchasePrice") as number,
        monthlyPotentialRent: number(values, "monthlyPotentialRent") as number,
        units: number(values, "units"),
        occupancyRate: occupancy === undefined ? Number.NaN : occupancy / 100,
        annualOperatingExpenses: number(values, "annualOperatingExpenses") as number,
        annualDebtService: number(values, "annualDebtService"),
        equityInvested: number(values, "equityInvested"),
      }) }])
    }
  }

  return <div className="space-y-5">
    <Heading eyebrow="Asset research" title={definition.title} description={definition.description} />
    <Section title="Research calculator" description="Enter values from a dated source. Keep units, currency and reporting periods consistent. Blank optional fields are not assumed to be zero.">
      <div className="mb-4 max-w-xs">
        <Field label="Currency / physical unit label">
          <input className={input} value={unit} onChange={event => setUnit(event.target.value)} placeholder={asset === "commodities" ? "e.g. metric tonnes" : asset === "digital-assets" ? "e.g. USD" : "e.g. PKR"} />
        </Field>
        <p className="mt-1 text-xs text-muted">Display label only; no conversion or unit normalization is performed.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {definition.inputs.map(field => <Field key={field.key} label={field.label}>
          <input className={input} type="number" step="any" value={values[field.key] ?? ""} onChange={event => setValues(current => ({ ...current, [field.key]: event.target.value }))} placeholder="Enter value" />
          {field.hint && <span className="text-xs text-muted">{field.hint}</span>}
        </Field>)}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={calculate} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:opacity-90"><Icon name="calculator" size={16}/> Calculate metrics</button>
        <button type="button" onClick={() => { setValues({}); setResults([]); setUnit("") }} className="min-h-11 rounded-lg border border-line px-4 text-sm font-semibold hover:bg-canvas">Clear inputs</button>
      </div>
    </Section>
    {results.length > 0 && <Section title="Calculated results" description={unit ? `Units / currency: ${unit}. Results are based only on the inputs above.` : "Results are based only on the inputs above."}>
      <div className="grid gap-3 xl:grid-cols-2">{results.map((item, index) => <ResultCard key={`${item.title}-${index}`} item={item}/>)}</div>
    </Section>}
    <section className={card + " p-4 sm:p-5"}>
      <h3 className="font-semibold">Important interpretation limits</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted">
        {asset === "commodities" && <><li>Supply balances require aligned periods and consistent physical units. A reconciliation gap is a prompt to investigate, not an automatic adjustment.</li><li>Contango and backwardation describe the supplied futures curve; they do not forecast spot returns.</li></>}
        {asset === "digital-assets" && <><li>Market capitalization and FDV depend on the supplied token price and supply definitions.</li><li>Staking reward and emission rates are arithmetic ratios, not guaranteed or risk-adjusted returns.</li></>}
        {asset === "real-estate" && <><li>NOI excludes financing, income taxes, capital reserves and transaction costs.</li><li>Cap rate uses the purchase price entered here; it is not an independently verified appraisal or comparable valuation.</li></>}
      </ul>
      <p className="mt-3 text-xs text-muted">These calculators do not fetch live market data, verify source documents or provide personalized investment advice. Save and cite the underlying sources in your research records.</p>
    </section>
  </div>
}
