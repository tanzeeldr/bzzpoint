import type { Evidence, Report } from "./research-data"

export type FindingSeverity = "blocking" | "warning" | "info"
export type ValidationFinding = {
  code: string
  severity: FindingSeverity
  title: string
  message: string
  metric?: string
}
export type ValidationResult = {
  policyVersion: string
  checkedAt: string
  passed: boolean
  blockingCount: number
  warningCount: number
  infoCount: number
  findings: ValidationFinding[]
}
export type GovernanceReport = Pick<Report,"id"|"year"|"stage"|"figures"|"restated"|"preview">

const finite = (entry?: Evidence) => entry && Number.isFinite(entry.value) ? entry.value : undefined
const close = (a:number,b:number) => Math.abs(a-b) <= Math.max(1,Math.max(Math.abs(a),Math.abs(b))*0.01)

export function validateDataset(report:GovernanceReport, reports:GovernanceReport[] = []):ValidationResult {
  const findings:ValidationFinding[]=[]
  const add=(code:string,severity:FindingSeverity,title:string,message:string,metric?:string)=>findings.push({code,severity,title,message,metric})
  const year=Number(report.year)
  if(!/^\d{4}$/.test(report.year)||year<1900||year>2100)add("invalid_reporting_year","blocking","Invalid reporting year","Enter a four-digit reporting year between 1900 and 2100.")
  const peers=reports.filter(r=>r.id!==report.id&&r.year===report.year&&r.stage===6&&!r.preview)
  if(peers.length&&!report.restated)add("duplicate_reporting_period","blocking","Duplicate approved reporting period","An approved dataset already exists for this company and fiscal year. Mark this report as a restatement only when it formally replaces the prior disclosure.")
  if(peers.length&&report.restated)add("restatement_requires_confirmation","warning","Restatement will supersede an earlier version",`Approving this restatement will supersede ${peers.length} currently approved dataset(s) for FY ${report.year}. Their approved snapshots will remain in version history.`)
  const figures=report.figures??{}
  const values=Object.fromEntries(Object.entries(figures).map(([name,entry])=>[name,finite(entry)]))
  for(const [name,entry] of Object.entries(figures))if(!Number.isFinite(entry.value))add("non_finite_value","blocking",`Invalid value: ${name}`, "Financial values must be finite numbers.",name)
  const required=["Revenue","Total Assets","Total Liabilities","Equity"]
  const missing=required.filter(name=>values[name]===undefined)
  if(missing.length)add("core_metric_coverage","warning","Core financial coverage is incomplete",`Consider reviewing these important metrics if they are disclosed: ${missing.join(", ")}.`)
  const check=(code:string,title:string,leftName:string,rightName:string,expected:number,actual:number|undefined)=>{
    if(actual===undefined)return
    if(!close(expected,actual))add(code,"warning",title,`${leftName} and ${rightName} do not reconcile. Difference: ${(expected-actual).toLocaleString("en-US",{maximumFractionDigits:4})}. Check signs, units, period and source rows.`)
  }
  if(values.Revenue!==undefined&&values["Cost of Sales"]!==undefined&&values["Gross Profit"]!==undefined)
    check("gross_profit_reconciliation","Gross profit reconciliation","Revenue less cost of sales","Gross profit",values.Revenue-values["Cost of Sales"],values["Gross Profit"])
  if(values["Total Assets"]!==undefined&&values["Total Liabilities"]!==undefined&&values.Equity!==undefined)
    check("balance_sheet_reconciliation","Balance sheet equation","Total assets","Total liabilities plus equity",values["Total Liabilities"]+values.Equity,values["Total Assets"])
  const bounds:[string,string,string][]=[
    ["Current Assets","Total Assets","Current assets exceed total assets."],
    ["Current Liabilities","Total Liabilities","Current liabilities exceed total liabilities."],
    ["Debt","Total Liabilities","Reported debt exceeds total liabilities; verify classification and units."],
    ["Cash","Current Assets","Cash exceeds current assets; verify reporting scope and units."]
  ]
  for(const [a,b,message] of bounds)if(values[a]!==undefined&&values[b]!==undefined&&values[a]>values[b]&&!close(values[a],values[b]))add("hierarchy_check","warning",`${a} exceeds ${b}`,message,a)
  for(const name of ["Revenue","Total Assets","Total Liabilities","Current Assets","Current Liabilities","Cash","Receivables","Inventory","Debt","Equity","Cost of Sales"])
    if(values[name]!==undefined&&values[name]<0)add("unexpected_negative_value","warning",`Unexpected negative ${name}`,"Confirm that the reported sign is correct and that expenses or contra-balances have not been inverted.",name)
  for(const [name,entry] of Object.entries(figures))if(!report.preview&&(!Number.isInteger(entry.page)||!entry.page||entry.page<1))add("missing_page_evidence","warning",`Missing page reference: ${name}`,"Add the source PDF page for this figure before approving the dataset.",name)
  if(Object.keys(figures).length===0)add("empty_dataset","blocking","No financial figures entered","At least one verified figure is required.")
  if(report.preview)add("preview_not_approvable","blocking","Preview data cannot be approved","Illustrative preview figures are not company disclosures and cannot enter the approved dataset.")
  const blockingCount=findings.filter(f=>f.severity==="blocking").length
  return {policyVersion:"bizpoint-governance-1.0",checkedAt:new Date().toISOString(),passed:blockingCount===0,blockingCount,warningCount:findings.filter(f=>f.severity==="warning").length,infoCount:findings.filter(f=>f.severity==="info").length,findings}
}

export function nextDatasetVersion(report:Report,figures:Record<string,Evidence>,validation:ValidationResult,approvedAt=new Date().toISOString()){
  const versions=report.versions??[]
  const versionNumber=(versions.reduce((max,v)=>Math.max(max,v.versionNumber),0))+1
  return {id:crypto.randomUUID(),versionNumber,approvedAt,approvalMethod:"manual" as const,policyVersion:validation.policyVersion,validation:{...validation,findings:validation.findings.map(f=>({...f}))},figures:Object.fromEntries(Object.entries(figures).map(([name,e])=>[name,{...e}]))}
}
