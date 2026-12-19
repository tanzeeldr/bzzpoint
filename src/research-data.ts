import { calculateRatio } from "./financial-intelligence"
import type { ValuationInputs } from "./valuation"
import type { MarketBar } from "./market-data"
import type { WatchlistItem,AlertRule,AlertEvent } from "./watchlist"

export type Evidence = { value: number; page?: number; excerpt?: string }
export type ReviewMetrics = { seconds:number; suggested:number; corrected:number; sourced:number }
export type DatasetVersion = { id:string; versionNumber:number; approvedAt:string; approvalMethod:"manual"|"automatic"; policyVersion:string; validation:{policyVersion:string;checkedAt:string;passed:boolean;blockingCount:number;warningCount:number;infoCount:number;findings:{code:string;severity:"blocking"|"warning"|"info";title:string;message:string;metric?:string}[]}; figures:Record<string,Evidence> }
export type Report = { id: string; name: string; year: string; periodType?:"annual"|"half_year"|"quarterly"|"interim"|"ttm"; periodStart?:string; periodEnd?:string; stage: number; figures?: Record<string,Evidence>; candidates?: Record<string,Evidence[]>; scale?: string; preview?: boolean; issue?: string; review?:ReviewMetrics; restated?:boolean; versions?:DatasetVersion[]; supersededBy?:string }
export type Company = { marketData?: MarketBar[]; id: string; name: string; symbol: string; sector: string; currency: string; basis: string; reports: Report[]; exchange?:string; figi?:string; compositeFigi?:string; shareClassFigi?:string; example?: number }
export type History = { label: string; date: string }
export type NoteRevision = { id: string; createdAt: string; title: string; text: string; tags: string }
export type Note = { id: string; title: string; text: string; tags: string; company: string; metric: string; document: string; revisions?: NoteRevision[] }
export type Citation = { companyId:string; reportId:string; metric:string; page:number; value:number }
export type Conclusion = { id:string; text:string; citations:Citation[] }
export type Project = { valuations?: Record<string,ValuationInputs>; id: string; name: string; description: string; category: string; tags: string; companies: string[]; notes: Note[]; thesis: Record<string, string>; updated: string; history: History[]; demo?: boolean; pilot?:boolean; conclusions?:Conclusion[] }
export type Research = { watchlist?:WatchlistItem[]; alertRules?:AlertRule[]; alertEvents?:AlertEvent[]; projects: Project[]; companies: Company[]; overrides?: Record<string,number>; resume?: string; profile?: { name: string; email: string; countryCode?: string; notifications: boolean } }
export const id = () => crypto.randomUUID()
export const categories = ["Industry Analysis", "Comparative Company Research", "Individual Company Research", "Investment Research", "Custom Research"]
export const stages = ["Document uploaded", "Document processing", "Financial data extraction", "Validation", "Awaiting user verification", "Dataset approved", "Analysis available"]
export const modules = ["Overview", "Documents", "Market Data", "Financial Statements", "Ratio Analysis", "Trend Analysis", "Cost & Economics", "Operational Analysis", "Earnings Quality", "Valuation", "Investment Intelligence", "Research Notes"]
export const thesisFields = ["Investment Overview", "Business Strengths", "Financial Strengths", "Competitive Position", "Growth Opportunities", "Risks", "Valuation Assumptions", "Bull Case", "Base Case", "Bear Case", "Final Assessment"]
export const capabilities = [
  ["statement", "Financial Statement Analysis", "Review historical statements with links to source figures."],
  ["ratio", "Financial Ratio Analysis", "Explore profitability, liquidity, solvency and returns."],
  ["trend", "Historical Trend Analysis", "Track how financial performance changes over time."],
  ["layers", "Cost & Business Economics", "Understand disclosed costs and operating economics."],
  ["activity", "Operational Efficiency", "Examine utilization, turnover and working capital."],
  ["shield", "Earnings Quality", "Investigate cash conversion and disclosure signals."],
  ["target", "Investment Valuation", "Test investment assumptions with valuation models."],
  ["compare", "Comparative Analysis", "Compare businesses using consistent financial metrics."],
]
export const workflows = [
  ["Upload annual reports", "Bring your own company disclosures."],
  ["Extract and verify data", "Review figures against their sources."],
  ["Analyze performance", "Explore statements, ratios and trends."],
  ["Compare and build research", "Document findings and develop a thesis."],
]
export const demoYears = [2021, 2022, 2023, 2024, 2025]
export function demo() {
  const companies: Company[] = ["Mehr Cement", "Crescent Kiln", "Indus Materials"].map((name, i) => ({
    id: `example-${i}`, name, symbol: ["DEMO-A", "DEMO-B", "DEMO-C"][i], sector: "Cement", currency: "PKR", basis: "Consolidated", example: i,
    reports: demoYears.filter((year) => !(i === 2 && year === 2022)).map((year) => ({ id: `sample-${i}-${year}`, name: `Illustrative annual report ${year}.pdf`, year: `${year}`, stage: 6 })),
  }))
  const project: Project = { id: "cement-demo", name: "Pakistan Cement Industry Analysis", description: "Compare the operating economics and financial performance of three fictional cement businesses.", category: categories[0], tags: "Cement, Demonstration", companies: companies.map((company) => company.id), notes: [], thesis: {}, updated: new Date().toISOString(), history: [], demo: true }
  return { companies, project }
}
export const statementGroups: Record<string, string[]> = {
  "Income Statement": ["Revenue", "Cost of Sales", "Gross Profit", "Operating Profit", "Net Profit"],
  "Balance Sheet": ["Cash", "Receivables", "Inventory", "Current Assets", "Total Assets", "Current Liabilities", "Total Liabilities", "Debt", "Equity"],
  "Cash Flow Statement": ["Operating Cash Flow", "Capital Expenditure", "Free Cash Flow"],
  "Changes in Equity": ["Opening Equity", "Net Profit", "Distributions", "Equity"],
}
export const reviewGroups:Record<string,string[]> = {...statementGroups, "Additional disclosures": ["Interest Expense","After-tax Operating Profit","Materials","Energy","Employee Costs","Depreciation"]}
export const approved = (report:Report) => report.stage===6 && !!report.figures && Object.keys(report.figures).length>0
export const pilotYears=[2021,2022,2023,2024,2025]
export const pilotCompanies=[["LUCK","Lucky Cement"],["FCCL","Fauji Cement"],["MLCF","Maple Leaf Cement"]]
export function verifiedReview(seconds:number,suggested:Record<string,Evidence>,final:Record<string,Evidence>):ReviewMetrics{
  return {seconds:Math.round(Math.max(0,seconds)),suggested:Object.keys(suggested).length,corrected:Object.entries(suggested).filter(([name,e])=>final[name]?.value!==e.value).length,sourced:Object.values(final).filter(e=>Number.isInteger(e.page)&&e.page!>0).length}
}
export function balanceCheck(figures:Record<string,Evidence>){
  const a=figures["Total Assets"]?.value,l=figures["Total Liabilities"]?.value,e=figures.Equity?.value
  if(a===undefined||l===undefined||e===undefined)return undefined
  return {difference:a-l-e, balanced:Math.abs(a-l-e)<=Math.max(1,Math.abs(a)*0.01)}
}
export function resolveCitation(citation:Citation,companies:Company[]){
  const company=companies.find(c=>c.id===citation.companyId)
  const report=company?.reports.find(r=>r.id===citation.reportId&&approved(r)&&!r.preview)
  const evidence=report?.figures?.[citation.metric]
  return company&&report&&evidence?.page===citation.page&&evidence.value===citation.value?{company,report,evidence}:undefined
}
export const hasPreview = (company:Company) => company.example!==undefined || company.reports.some(r=>r.preview&&approved(r))
export function suggestBatchYears(reports:Report[], all:Report[], latest=new Date().getFullYear()-1) {
  const used=new Set(all.map(r=>r.year).filter(Boolean))
  return reports.map(report=>{
    if(report.year)return report
    while(used.has(String(latest))&&latest>1900)latest--
    const year=String(latest)
    used.add(year)
    return {...report,year}
  })
}
export const analysisYears = (companies:Company[]) => {
  const years=companies.flatMap(c=>c.reports.filter(r=>approved(r)||c.example!==undefined&&r.stage===6).map(r=>+r.year)).filter(y=>Number.isInteger(y)&&y>=1900&&y<=2100)
  return years.length?Array.from({length:Math.max(...years)-Math.min(...years)+1},(_,i)=>Math.min(...years)+i):[]
}
export function financials(company: Company, year: number): Record<string, number> | undefined {
  const reviewed=company.reports.find(r=>+r.year===year&&approved(r))
  if(reviewed?.figures){
    const v=Object.fromEntries(Object.entries(reviewed.figures).map(([key,entry])=>[key,entry.value]))
    if(v["Free Cash Flow"]===undefined&&v["Operating Cash Flow"]!==undefined&&v["Capital Expenditure"]!==undefined)v["Free Cash Flow"]=v["Operating Cash Flow"]-Math.abs(v["Capital Expenditure"])
    return v
  }
  if (company.example === undefined || !company.reports.some((r) => +r.year === year && r.stage === 6 && r.id.startsWith("sample-"))) return
  return illustrativeFinancials(year,company.example)
}
function illustrativeFinancials(year:number,k:number):Record<string,number> {
  const t = year - 2021
  const revenueFor=(offset:number)=>Math.round((46500 - 9200*k)*1.13**Math.max(-30,Math.min(30,offset))*(1+.018*k*Math.sin(offset)))
  const revenue = revenueFor(t)
  const gross = Math.round(revenue * (.265 - .021 * k + .008 * Math.max(-5,Math.min(10,t))))
  const operating = gross - Math.round(revenue * .087)
  const profit = Math.round(operating * (.69 - .05 * k))
  const assets = Math.round(revenue * (1.67 + .12 * k))
  const equity = Math.round(assets * (.57 - .06 * k))
  const priorEquity = Math.round(revenueFor(t-1) * (1.67 + .12 * k) * (.57 - .06 * k))
  const ocf = Math.round(profit * (1.24 + .03 * Math.max(-5,Math.min(10,t)) - .08 * k))
  const capex = Math.round(revenue * .069)
  return { Revenue: revenue, "Cost of Sales": revenue - gross, "Gross Profit": gross, "Operating Profit": operating, "Net Profit": profit,
    Cash: Math.round(assets * .08), Receivables: Math.round(revenue * .12), Inventory: Math.round(revenue * .18), "Current Assets": Math.round(assets * .34), "Total Assets": assets,
    "Current Liabilities": Math.round(assets * (.21 + .025 * k)), "Total Liabilities": assets - equity, Debt: Math.round(assets * (.25 + .03 * k)), Equity: equity,
    "Operating Cash Flow": ocf, "Capital Expenditure": capex, "Free Cash Flow": ocf - capex, "Opening Equity": priorEquity, Distributions: priorEquity + profit - equity,
    "Interest Expense": Math.round(operating * .18), "After-tax Operating Profit": Math.round(operating*.72), "Materials": Math.round((revenue - gross) * .38), "Energy": Math.round((revenue - gross) * .26), "Employee Costs": Math.round((revenue - gross) * .12), Depreciation: Math.round((revenue - gross) * .09),
  }
}
export function previewFigures(company:Company,year:number):Record<string,Evidence> {
  const seed=Array.from(company.id).reduce((sum,char)=>Math.imul(sum^char.charCodeAt(0),16777619)>>>0,2166136261)
  return Object.fromEntries(Object.entries(illustrativeFinancials(year,seed/4294967295*2)).map(([name,value])=>[name,{value}]))
}
type Ratio = { name: string; group: string; inputs: string[]; expression: string; unit: string; interpretation: string; calculate: (...values: number[]) => number }
const divide = (a: number, b: number) => a / b
const percent = (a: number, b: number) => a / b * 100
const ratio = (group: string, name: string, inputs: string[], unit: string, interpretation: string, calculate: Ratio["calculate"] = unit === "%" ? percent : divide, expression = inputs.join(" ÷ ")) : Ratio => ({ group, name, inputs, unit, interpretation, calculate, expression })
export const ratios = [
  ratio("Liquidity", "Current Ratio", ["Current Assets", "Current Liabilities"], "×", "Shows coverage of short-term obligations by current assets."),
  ratio("Liquidity", "Quick Ratio", ["Current Assets", "Inventory", "Current Liabilities"], "×", "Excludes inventory from current assets.", (a, i, l) => (a-i)/l, "(Current assets − inventory) ÷ current liabilities"),
  ratio("Liquidity", "Cash Ratio", ["Cash", "Current Liabilities"], "×", "Measures immediate coverage using disclosed cash."),
  ratio("Profitability", "Gross Profit Margin", ["Gross Profit", "Revenue"], "%", "Shows the share of revenue remaining after cost of sales."),
  ratio("Profitability", "Operating Profit Margin", ["Operating Profit", "Revenue"], "%", "Shows profitability before financing and taxes."),
  ratio("Profitability", "Net Profit Margin", ["Net Profit", "Revenue"], "%", "Shows the share of revenue retained as net income."),
  ratio("Returns", "Return on Equity", ["Net Profit", "Equity"], "%", "Relates profit to closing equity in this prototype."),
  ratio("Returns", "Return on Assets", ["Net Profit", "Total Assets"], "%", "Relates profit to closing assets in this prototype."),
  ratio("Returns", "Return on Invested Capital", ["After-tax Operating Profit", "Debt", "Equity", "Cash"], "%", "Uses closing debt plus equity less cash as invested capital. Requires an explicitly supported after-tax operating profit.", (profit,debt,equity,cash)=>100*profit/(debt+equity-cash), "After-tax operating profit ÷ (debt + equity − cash)"),
  ratio("Solvency", "Debt-to-Equity", ["Debt", "Equity"], "×", "Shows financial debt relative to shareholder equity."),
  ratio("Solvency", "Debt Ratio", ["Total Liabilities", "Total Assets"], "%", "Shows the share of assets funded by liabilities."),
  ratio("Solvency", "Interest Coverage", ["Operating Profit", "Interest Expense"], "×", "Measures operating profit relative to interest expense."),
  ratio("Efficiency", "Asset Turnover", ["Revenue", "Total Assets"], "×", "Shows sales generated per unit of closing assets."),
  ratio("Efficiency", "Inventory Turnover", ["Cost of Sales", "Inventory"], "×", "Shows cost of sales relative to closing inventory."),
  ratio("Efficiency", "Receivables Turnover", ["Revenue", "Receivables"], "×", "Uses revenue as a proxy where credit sales are not disclosed."),
  ratio("Cash Flow", "Operating Cash Flow Ratio", ["Operating Cash Flow", "Current Liabilities"], "×", "Compares operating cash against short-term liabilities."),
  ratio("Cash Flow", "Free Cash Flow", ["Operating Cash Flow", "Capital Expenditure"], "m", "Shows operating cash after capital expenditure.", (a, b) => a-Math.abs(b), "Operating cash flow − capital expenditure"),
]
export function ratioValue(item: Ratio, figures?: Record<string, number>) {
  return calculateRatio(item, figures).value
}
export const fmt = (value?: number, unit = "") => value === undefined || !Number.isFinite(value) ? "—" : `${new Intl.NumberFormat("en-PK", { maximumFractionDigits: unit ? 3 : 6 }).format(value)}${unit}`
export function reportingPeriod(companies: Company[]) {
  const years = companies.flatMap(c => c.reports.map(r => Number(r.year))).filter(year => year >= 1900 && year <= 2100).sort((a,b) => a-b)
  return !years.length ? "Not set" : years[0] === years.at(-1) ? String(years[0]) : `${years[0]}–${years.at(-1)}`
}
