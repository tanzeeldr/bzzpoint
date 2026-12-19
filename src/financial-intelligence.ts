export type CalculationStatus = "calculated" | "missing_inputs" | "zero_denominator" | "invalid_inputs" | "unusual_base"
export type RatioDefinition = { code:string; name:string; group:string; inputs:string[]; unit:string; expression:string; interpretation:string; calculate:(...values:number[])=>number }
export type CalculationResult = { code:string; name:string; status:CalculationStatus; value?:number; unit:string; expression:string; inputs:Record<string,number>; missingInputs:string[]; explanation:string }
export const CALCULATION_ENGINE_VERSION = "bizpoint-financial-engine-2.0.0"
export const FORMULA_VERSION = 2

const divide=(a:number,b:number)=>a/b
const percent=(a:number,b:number)=>a/b*100
export const financialRatios:RatioDefinition[] = [
 {code:"current_ratio",name:"Current Ratio",group:"Liquidity",inputs:["Current Assets","Current Liabilities"],unit:"×",expression:"Current assets ÷ current liabilities",interpretation:"Short-term asset coverage of current liabilities.",calculate:divide},
 {code:"quick_ratio",name:"Quick Ratio",group:"Liquidity",inputs:["Current Assets","Inventory","Current Liabilities"],unit:"×",expression:"(Current assets − inventory) ÷ current liabilities",interpretation:"Short-term coverage excluding inventory.",calculate:(a,i,l)=>(a-i)/l},
 {code:"cash_ratio",name:"Cash Ratio",group:"Liquidity",inputs:["Cash","Current Liabilities"],unit:"×",expression:"Cash ÷ current liabilities",interpretation:"Immediate coverage using disclosed cash.",calculate:divide},
 {code:"gross_margin",name:"Gross Profit Margin",group:"Profitability",inputs:["Gross Profit","Revenue"],unit:"%",expression:"Gross profit ÷ revenue × 100",interpretation:"Revenue remaining after cost of sales.",calculate:percent},
 {code:"operating_margin",name:"Operating Profit Margin",group:"Profitability",inputs:["Operating Profit","Revenue"],unit:"%",expression:"Operating profit ÷ revenue × 100",interpretation:"Operating profit as a share of revenue.",calculate:percent},
 {code:"net_margin",name:"Net Profit Margin",group:"Profitability",inputs:["Net Profit","Revenue"],unit:"%",expression:"Net profit ÷ revenue × 100",interpretation:"Net income retained from each unit of revenue.",calculate:percent},
 {code:"roe",name:"Return on Equity",group:"Returns",inputs:["Net Profit","Equity"],unit:"%",expression:"Net profit ÷ closing equity × 100",interpretation:"Uses closing equity; use the average-balance helper when opening and closing balances are both available.",calculate:percent},
 {code:"roa",name:"Return on Assets",group:"Returns",inputs:["Net Profit","Total Assets"],unit:"%",expression:"Net profit ÷ closing total assets × 100",interpretation:"Uses closing assets; use the average-balance helper when opening and closing balances are both available.",calculate:percent},
 {code:"roic",name:"Return on Invested Capital",group:"Returns",inputs:["After-tax Operating Profit","Debt","Equity","Cash"],unit:"%",expression:"After-tax operating profit ÷ (debt + equity − cash) × 100",interpretation:"Requires separately supported after-tax operating profit and closing invested capital inputs.",calculate:(p,d,e,c)=>percent(p,d+e-c)},
 {code:"debt_equity",name:"Debt-to-Equity",group:"Solvency",inputs:["Debt","Equity"],unit:"×",expression:"Debt ÷ equity",interpretation:"Financial debt relative to shareholder equity.",calculate:divide},
 {code:"debt_ratio",name:"Debt Ratio",group:"Solvency",inputs:["Total Liabilities","Total Assets"],unit:"%",expression:"Total liabilities ÷ total assets × 100",interpretation:"Share of assets funded by liabilities.",calculate:percent},
 {code:"interest_coverage",name:"Interest Coverage",group:"Solvency",inputs:["Operating Profit","Interest Expense"],unit:"×",expression:"Operating profit ÷ interest expense",interpretation:"Operating profit available relative to interest expense.",calculate:divide},
 {code:"asset_turnover",name:"Asset Turnover",group:"Efficiency",inputs:["Revenue","Total Assets"],unit:"×",expression:"Revenue ÷ closing total assets",interpretation:"Revenue generated per unit of closing assets.",calculate:divide},
 {code:"inventory_turnover",name:"Inventory Turnover",group:"Efficiency",inputs:["Cost of Sales","Inventory"],unit:"×",expression:"Cost of sales ÷ closing inventory",interpretation:"Cost of sales relative to closing inventory.",calculate:divide},
 {code:"receivables_turnover",name:"Receivables Turnover",group:"Efficiency",inputs:["Revenue","Receivables"],unit:"×",expression:"Revenue ÷ closing receivables",interpretation:"Uses revenue as a proxy when credit sales are not disclosed.",calculate:divide},
 {code:"ocf_ratio",name:"Operating Cash Flow Ratio",group:"Cash Flow",inputs:["Operating Cash Flow","Current Liabilities"],unit:"×",expression:"Operating cash flow ÷ current liabilities",interpretation:"Operating cash flow relative to current liabilities.",calculate:divide},
 {code:"free_cash_flow",name:"Free Cash Flow",group:"Cash Flow",inputs:["Operating Cash Flow","Capital Expenditure"],unit:"m",expression:"Operating cash flow − absolute capital expenditure",interpretation:"Operating cash remaining after capital expenditure.",calculate:(ocf,capex)=>ocf-Math.abs(capex)},
]
export type RatioCalculationDefinition=Pick<RatioDefinition,"name"|"inputs"|"unit"|"expression"|"interpretation"|"calculate">&Partial<Pick<RatioDefinition,"code">>
export function calculateRatio(definition:RatioCalculationDefinition,figures?:Record<string,number>):CalculationResult{
 const missingInputs=definition.inputs.filter(k=>figures?.[k]===undefined||!Number.isFinite(figures[k]))
 const inputs=Object.fromEntries(definition.inputs.filter(k=>figures?.[k]!==undefined&&Number.isFinite(figures[k])).map(k=>[k,figures![k]]))
 const base={code:definition.code??definition.name.toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,""),name:definition.name,unit:definition.unit,expression:definition.expression,inputs,missingInputs}
 if(!figures||missingInputs.length)return {...base,status:"missing_inputs",explanation:`Missing or invalid inputs: ${missingInputs.join(", ")}.`}
 const denominator=definition.code==="quick_ratio"?figures["Current Liabilities"]:definition.code==="roic"?figures.Debt+figures.Equity-figures.Cash:definition.code!=="free_cash_flow"&&definition.inputs.length>1?figures[definition.inputs.at(-1)!]:undefined
 if(denominator===0)return {...base,status:"zero_denominator",explanation:"The denominator is zero; this metric is not mathematically defined."}
 const value=definition.calculate(...definition.inputs.map(k=>figures[k]))
 if(!Number.isFinite(value))return {...base,status:"invalid_inputs",explanation:"The supplied inputs do not produce a finite result."}
 const unusual=denominator!==undefined&&denominator<0
 return {...base,status:unusual?"unusual_base":"calculated",value,explanation:unusual?"Calculated using a negative denominator. Interpret cautiously and inspect the underlying disclosure.":definition.interpretation}
}
export function calculateGrowth(current?:number,prior?:number){
 if(current===undefined||prior===undefined||!Number.isFinite(current)||!Number.isFinite(prior))return {status:"missing_inputs" as const}
 if(prior===0)return {status:"zero_base" as const}
 const value=(current/prior-1)*100
 if(!Number.isFinite(value))return {status:"invalid_inputs" as const}
 return {status:prior<0?"unusual_base" as const:"calculated" as const,value}
}
export function calculateCagr(first?:number,last?:number,periods=0){
 if(first===undefined||last===undefined||!Number.isFinite(first)||!Number.isFinite(last)||!Number.isInteger(periods)||periods<=0)return {status:"missing_inputs" as const}
 if(first<=0||last<0)return {status:"non_positive_base" as const}
 const value=(Math.pow(last/first,1/periods)-1)*100
 return Number.isFinite(value)?{status:"calculated" as const,value}:{status:"invalid_inputs" as const}
}
export type AverageBalanceResult={status:CalculationStatus;value?:number;averageBalance?:number;openingBalance?:number;closingBalance?:number;explanation:string}
export function calculateReturnOnAverageBalance(numerator?:number,openingBalance?:number,closingBalance?:number):AverageBalanceResult{
 if([numerator,openingBalance,closingBalance].some(v=>v===undefined))return {status:"missing_inputs",explanation:"Opening and closing balances plus the numerator are required. Closing-balance substitution is intentionally not performed."}
 if(![numerator,openingBalance,closingBalance].every(v=>Number.isFinite(v)))return {status:"invalid_inputs",explanation:"All inputs must be finite numbers."}
 const averageBalance=(openingBalance!+closingBalance!)/2
 if(!Number.isFinite(averageBalance))return {status:"invalid_inputs",explanation:"The average balance is not finite."}
 if(averageBalance===0)return {status:"zero_denominator",averageBalance,openingBalance,closingBalance,explanation:"Average balance is zero; the return ratio is undefined."}
 const value=numerator!/averageBalance*100
 if(!Number.isFinite(value))return {status:"invalid_inputs",averageBalance,openingBalance,closingBalance,explanation:"The supplied values do not produce a finite return."}
 const unusual=averageBalance<0
 return {status:unusual?"unusual_base":"calculated",value,averageBalance,openingBalance,closingBalance,explanation:unusual?"Calculated on a negative average balance. Interpret cautiously.":"Calculated using the average of opening and closing balances."}
}
export function calculateAverageBalanceRatio(code:string,numerator?:number,openingBalance?:number,closingBalance?:number){
 const result=calculateReturnOnAverageBalance(numerator,openingBalance,closingBalance)
 return {...result,code,formula:"Numerator ÷ ((opening balance + closing balance) ÷ 2) × 100",formulaVersion:FORMULA_VERSION}
}

export type PeriodType="annual"|"half_year"|"quarterly"|"interim"|"ttm"
export type FinancialPeriod={type:PeriodType;start:string;end:string;fiscalYear?:number;label?:string}
const validDate=(value:string)=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value
export function validateFinancialPeriod(period:FinancialPeriod){
 const errors:string[]=[]
 if(!validDate(period.start)||!validDate(period.end))errors.push("Period start and end must be valid ISO calendar dates.")
 else if(period.end<period.start)errors.push("Period end cannot precede period start.")
 if(period.fiscalYear!==undefined&&(!Number.isInteger(period.fiscalYear)||period.fiscalYear<1900||period.fiscalYear>2100))errors.push("Fiscal year must be an integer between 1900 and 2100.")
 if(period.type==="quarterly"&&validDate(period.start)&&validDate(period.end)){
  const days=(Date.parse(period.end)-Date.parse(period.start))/86400000+1
  if(days<70||days>110)errors.push("A quarterly period should cover approximately three months; verify the dates.")
 }
 if(period.type==="half_year"&&validDate(period.start)&&validDate(period.end)){
  const days=(Date.parse(period.end)-Date.parse(period.start))/86400000+1
  if(days<150||days>220)errors.push("A half-year period should cover approximately six months; verify the dates.")
 }
 return {valid:errors.length===0,errors}
}
export function periodKey(period:FinancialPeriod){return `${period.type}:${period.start}:${period.end}`}
export function comparablePeriodSet(periods:FinancialPeriod[]){
 const invalid=periods.filter(p=>!validateFinancialPeriod(p).valid)
 const keys=periods.map(periodKey)
 const unique=new Set(keys)
 const types=new Set(periods.map(p=>p.type))
 const starts=periods.map(p=>p.start),ends=periods.map(p=>p.end)
 const exactMatch=periods.length>0&&unique.size===1
 const sameType=types.size<=1
 const overlapping=periods.length>0&&Math.max(...starts.map(Date.parse))<=Math.min(...ends.map(Date.parse))
 return {comparable:invalid.length===0&&exactMatch&&sameType,exactMatch,sameType,overlapping,invalidCount:invalid.length,reason:invalid.length?"One or more reporting periods are invalid.":!exactMatch?"Reporting periods must have identical start and end dates and period type.":undefined}
}
export function commonPeriodKeys(companyPeriods:Record<string,string[]>){
 const lists=Object.values(companyPeriods)
 if(!lists.length)return []
 return lists.slice(1).reduce((shared,items)=>shared.filter(item=>items.includes(item)),[...lists[0]]).sort()
}
export function comparisonCompatibility(companies:{currency:string;basis:string;period?:string;example?:number}[]){
 const currencies=new Set(companies.map(c=>c.currency.trim().toUpperCase()))
 const bases=new Set(companies.map(c=>c.basis.trim().toLowerCase()))
 const periods=new Set(companies.map(c=>c.period??"unspecified"))
 const previewMixed=companies.some(c=>c.example!==undefined)&&companies.some(c=>c.example===undefined)
 return {comparable:currencies.size<=1&&bases.size<=1&&periods.size<=1&&!previewMixed,mixedCurrency:currencies.size>1,mixedBasis:bases.size>1,mixedPeriod:periods.size>1,mixedPreview:previewMixed}
}
export const canonicalFinancialAliases:Record<string,string[]> = {
 "Revenue":["revenue","net sales","sales revenue","turnover","total income from operations"],
 "Cost of Sales":["cost of sales","cost of goods sold","cost of revenue","direct costs"],
 "Gross Profit":["gross profit","gross income"],
 "Operating Profit":["operating profit","operating income","profit from operations","ebit"],
 "Net Profit":["net profit","profit after tax","profit for the year","net income","profit attributable to owners"],
 "Cash":["cash","cash and cash equivalents","cash equivalents"],
 "Receivables":["trade receivables","trade and other receivables","accounts receivable","receivables"],
 "Inventory":["inventory","inventories","stock"],
 "Current Assets":["current assets","total current assets"],
 "Total Assets":["total assets","assets total"],
 "Current Liabilities":["current liabilities","total current liabilities"],
 "Total Liabilities":["total liabilities","liabilities total"],
 "Debt":["borrowings","total borrowings","interest-bearing debt","financial debt","loans and borrowings"],
 "Equity":["total equity","shareholders equity","shareholders' equity","total shareholders funds","equity attributable to owners"],
 "Operating Cash Flow":["net cash from operating activities","cash generated from operations","operating cash flow","net cash generated from operating activities"],
 "Capital Expenditure":["capital expenditure","additions to property plant and equipment","purchase of property plant and equipment","purchase of fixed assets"],
 "Interest Expense":["finance costs","finance cost","interest expense","borrowing costs"],
}
const normalizeFinancialLabel=(label:string)=>label.toLowerCase().normalize("NFKC").replace(/&/g," and ").replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ")
export function standardizeFinancialFigures(source:Record<string,number>){
 const aliases=new Map<string,string>()
 for(const [canonical,names] of Object.entries(canonicalFinancialAliases)){aliases.set(normalizeFinancialLabel(canonical),canonical);for(const name of names)aliases.set(normalizeFinancialLabel(name),canonical)}
 const figures:Record<string,number>={},unmapped:string[]=[],sources:Record<string,{label:string;value:number}[]>={}
 for(const [label,value] of Object.entries(source)){
  if(!Number.isFinite(value)){unmapped.push(label);continue}
  const canonical=aliases.get(normalizeFinancialLabel(label))
  if(!canonical){unmapped.push(label);continue}
  sources[canonical]=[...(sources[canonical]??[]),{label,value}]
  if(figures[canonical]===undefined)figures[canonical]=value
 }
 const conflicts=Object.entries(sources).filter(([,entries])=>new Set(entries.map(e=>e.value)).size>1).map(([canonical,entries])=>({canonical,sourceLabels:entries.map(e=>e.label),values:entries.map(e=>e.value)}))
 return {figures,unmapped,conflicts}
}
export type CalculationProvenance={
 engineVersion:string;formulaVersion:number;calculationCode:string;formula:string;unit:string;
 inputs:Record<string,{value:number;figureId?:string;page?:number;excerpt?:string}>;
 result:{status:CalculationStatus;value?:number};datasetVersionId?:string;period?:FinancialPeriod;
 currency?:string;accountingBasis?:string;calculatedAt:string;sourceFingerprint:string
}
export function buildCalculationProvenance(args:{
 result:CalculationResult;datasetVersionId?:string;period?:FinancialPeriod;currency?:string;accountingBasis?:string;
 evidence?:Record<string,{figureId?:string;page?:number;excerpt?:string}>;calculatedAt?:string
}):CalculationProvenance{
 const inputs=Object.fromEntries(Object.entries(args.result.inputs).map(([name,value])=>[name,{value,...args.evidence?.[name]}]))
 const canonical=JSON.stringify({engine:CALCULATION_ENGINE_VERSION,formulaVersion:FORMULA_VERSION,code:args.result.code,formula:args.result.expression,inputs,datasetVersionId:args.datasetVersionId,period:args.period,currency:args.currency,accountingBasis:args.accountingBasis})
 let hash=2166136261
 for(let i=0;i<canonical.length;i++)hash=Math.imul(hash^canonical.charCodeAt(i),16777619)>>>0
 return {engineVersion:CALCULATION_ENGINE_VERSION,formulaVersion:FORMULA_VERSION,calculationCode:args.result.code,formula:args.result.expression,unit:args.result.unit,inputs,result:{status:args.result.status,value:args.result.value},datasetVersionId:args.datasetVersionId,period:args.period,currency:args.currency,accountingBasis:args.accountingBasis,calculatedAt:args.calculatedAt??new Date().toISOString(),sourceFingerprint:hash.toString(16).padStart(8,"0")}
}
