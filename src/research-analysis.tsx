import { useState } from "react"
import { calculateGrowth, calculateRatio, comparisonCompatibility, commonPeriodKeys } from "./financial-intelligence"
import { analysisYears, approved, financials, fmt, hasPreview, ratioValue, ratios, statementGroups } from "./research-data"
import type { Company } from "./research-data"
import { badge, button, Dialog, Empty, Field, Icon, input, Plot, primary, Section, Table, Tabs, td } from "./research-ui"

type Point = { name: string; year: number; value: number; company: Company }
type SourceProps = { source: (point: Point) => void; values: (company: Company, year: number) => Record<string, number> | undefined }
const metricOptions = ["All Metrics", "Revenue", "Revenue Growth", "Operating Profit", "Cost of Sales", "Net Profit", "Total Assets", "Debt", "Operating Cash Flow", "Working Capital", ...ratios.map(r=>r.name)]
function metricValue(metric:string, company:Company, year:number, values:SourceProps["values"]) {
  const figures=values(company,year)
  if(metric==="Working Capital") return figures ? figures["Current Assets"]-figures["Current Liabilities"] : undefined
  if(metric==="Revenue Growth") {const prior=values(company,year-1)?.Revenue;return calculateGrowth(figures?.Revenue,prior).value}
  const ratio=ratios.find(r=>r.name===metric)
  return ratio ? ratioValue(ratio,figures) : figures?.[metric]
}
const metricUnit = (name:string) => ratios.find(r=>r.name===name)?.unit ?? (name==="Revenue Growth"?"%":"m")
const demoMessage = "Includes preview figures · Not reported financial data."

export function SourceDialog({point,close,correct,openPage}:{point:Point;close:()=>void;correct:(value:number)=>void;openPage?:(reportId:string,page:number)=>void}) {
  const [value,setValue]=useState(String(point.value))
  const [editing,setEditing]=useState(false)
  const report=point.company.reports.find(r=>+r.year===point.year&&approved(r))??point.company.reports.find(r=>+r.year===point.year&&r.id.startsWith("sample-"))
  const evidence=report?.figures?.[point.name]
  const calculated=!!report?.figures&&!evidence
  const preview=report?.preview||report?.id.startsWith("sample-")
  return <Dialog title={point.name} close={close}><div className="space-y-3 text-sm text-muted"><p className={badge}>{preview?"Preview figure":calculated?"Calculated from approved inputs":"User-verified source"}</p><p className="font-semibold text-ink">{point.company.name} · FY {point.year} · {point.company.basis}</p><p className="break-words">{preview?"Generated for exploration. Not sourced from the PDF.":<>{report?.name??"No linked PDF"}{evidence?.page?` · PDF page ${evidence.page}`:report?.figures&&!calculated?" · Page not recorded":""}</>}</p>{evidence?.excerpt&&!preview&&<blockquote className="rounded-lg bg-tint p-3">{evidence.excerpt}</blockquote>}{calculated&&<p>Operating cash flow minus the absolute value of capital expenditure.</p>}
    {editing ? <form className="grid gap-3" onSubmit={e=>{e.preventDefault();if(value.trim() && Number.isFinite(+value)){correct(+value);close()}}}><Field label={`Corrected value (${point.company.currency} millions)`}><input required type="number" step="any" className={input} value={value} onChange={e=>setValue(e.target.value)}/></Field><button className={button}>Apply correction</button></form> : <><p className="text-xl font-bold text-ink">{point.company.currency} {fmt(point.value)}m</p><div className="flex flex-wrap gap-2">{openPage&&report&&evidence?.page&&!preview&&<button className={primary} onClick={()=>openPage(report.id,evidence.page!)}>Open PDF page {evidence.page}</button>}{!calculated&&<button className={button} onClick={()=>setEditing(true)}>Edit / correct data</button>}</div></>}
  </div></Dialog>
}

export function Statements({company,source,values,openReports}:{company:Company;openReports:()=>void}&SourceProps) {
  const [statement,setStatement]=useState(Object.keys(statementGroups)[0])
  const years=analysisYears([company])
  if(!years.length) return <Section title="Financial Statements"><Empty icon="statement" title="No approved financial figures" description="Extract and verify an annual report to unlock financial statements." action={<button className={primary} onClick={openReports}>Go to reports</button>}/></Section>
  return <Section title="Financial Statements" description={`${company.currency} millions · ${company.basis} · FY ${years[0]}${years.length>1?`–${years.at(-1)}`:""}`}>
    {hasPreview(company)&&<p className={`${badge} mb-3`}>{demoMessage}</p>}
    <div className="mb-4 grid gap-2 sm:grid-cols-3">
      {["Revenue","Net Profit","Operating Cash Flow"].map(name=>{const value=values(company,years[0])?.[name];const prior=years.length>1?values(company,years[1])?.[name]:undefined;const change=prior!==undefined&&prior!==0&&value!==undefined?(value-prior)/Math.abs(prior)*100:undefined;return <article key={name} className="rounded-xl border border-line bg-canvas p-3"><p className="text-xs font-semibold text-muted">{name} · FY {years[0]}</p><p className="mt-1 text-xl font-bold tabular-nums">{fmt(value)} <span className="text-xs font-medium text-muted">{company.currency} m</span></p><p className="mt-1 text-xs text-muted">{change===undefined?"Prior-year comparison unavailable":`${change>=0?"+":""}${fmt(change,"%")} vs FY ${years[1]}`}</p></article>})}
    </div>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">Detailed financial statements</p><p className="text-xs text-muted">Select any reported value to inspect its source</p></div>
    <Tabs label="Financial statements" items={Object.keys(statementGroups)} value={statement} change={setStatement}/>
    <div className="mt-4"><Table head={["Particulars",...years.map(String)]}>{statementGroups[statement].map(name=><tr key={name}><th scope="row" className={`${td} min-w-36 font-semibold`}>{name}</th>{years.map(year=>{const v=values(company,year)?.[name];return <td key={year} className="px-1 text-right">{v===undefined?<span aria-label="No approved value" className="px-2 text-muted">—</span>:<button onClick={()=>source({name,year,value:v,company})} className="min-h-11 rounded px-2 text-brand underline underline-offset-4 hover:bg-tint" aria-label={`Inspect ${name}, ${year}: ${fmt(v)}`}>{fmt(v)}</button>}</td>})}</tr>)}</Table></div>
    <p className="mt-4 flex items-start gap-2 rounded-xl bg-canvas p-3 text-sm text-muted"><Icon name="info" size={17}/> Select an available value to inspect its source. A dash means no approved value, not zero.</p>
  </Section>
}

export function RatioAnalysis({company,values,source,openReports}:{company:Company;openReports:()=>void}&SourceProps) {
  const [group,setGroup]=useState("Profitability")
  const [name,setName]=useState("Gross Profit Margin")
  const current=ratios.find(r=>r.name===name)!
  const years=analysisYears([company])
  const points=years.map(year=>ratioValue(current,values(company,year)))
  const available=points.filter((n):n is number=>n!==undefined)
  const latestIndex=points.reduce<number>((last,v,i)=>v===undefined?last:i,-1)
  const latestYear=years[latestIndex]
  const latestCalculation=latestYear===undefined?undefined:calculateRatio(current,values(company,latestYear))
  const avg=(window:number)=>latestIndex+1>=window&&points.slice(latestIndex-window+1,latestIndex+1).every(v=>v!==undefined)?points.slice(latestIndex-window+1,latestIndex+1).reduce<number>((sum,v)=>sum+v!,0)/window:undefined
  const stats=[["Latest",points[latestIndex]],["Previous year",points[latestIndex-1]],["5-year average",avg(5)],["10-year average",avg(10)],["Highest",available.length?Math.max(...available):undefined],["Lowest",available.length?Math.min(...available):undefined]] as const
  if(!years.length)return <Section title="Ratio Analysis"><Empty icon="ratio" title="No approved financial figures" description="Verify an annual report to calculate ratios from the available inputs." action={<button className={primary} onClick={openReports}>Go to reports <Icon name="arrow" size={16}/></button>}/></Section>
  return <Section title="Ratio Analysis" description={hasPreview(company)?demoMessage:"Ratio outputs require verified inputs."}>
    <div className="mb-4 rounded-xl border border-line bg-canvas p-3"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">1 · Choose a ratio category</p><Tabs items={[...new Set(ratios.map(r=>r.group))]} label="Ratio categories" value={group} change={g=>{setGroup(g);setName(ratios.find(r=>r.group===g)!.name)}}/>
    <div className="mt-3 max-w-md"><Field label="2 · Select a financial ratio"><select className={input} value={name} onChange={e=>setName(e.target.value)}>{ratios.filter(r=>r.group===group).map(r=><option key={r.name}>{r.name}</option>)}</select></Field></div></div>
    <div className="mb-2 flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-muted">3 · Latest performance</p><h3 className="text-lg font-bold">{name}</h3></div><p className="text-sm text-muted">{latestYear===undefined?"No latest year":`FY ${latestYear} · ${current.unit}`}</p></div>
    <dl className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">{stats.map(([label,value])=><div key={label} className="rounded-lg border border-line bg-canvas p-3"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-lg font-bold">{fmt(value,current.unit)}</dd></div>)}</dl>
    <div className="mb-2"><p className="text-xs font-semibold uppercase tracking-wide text-muted">4 · Historical movement</p><Plot years={years.slice(-10)} series={[{label:name,values:points.slice(-10)}]} unit={current.unit} yLabel={current.unit==="m"?`${company.currency} millions`:current.unit==="%"?"Percentage (%)":`Ratio (${current.unit})`}/></div>
    <div className="mt-4 grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-line p-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">5 · How to interpret</p><h3 className="font-bold">Formula & interpretation</h3><p className="mt-2 text-sm font-semibold text-brand">{current.expression}</p><p className="mt-2 text-sm text-muted">{current.interpretation} Averages require a complete observation window.</p>{latestCalculation&&latestCalculation.status!=="calculated"&&<p role="status" className="mt-2 rounded-lg bg-tint p-3 text-sm text-muted">{latestCalculation.explanation}</p>}</div><div className="rounded-xl border border-line p-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">6 · Trace the calculation</p><h3 className="font-bold">Source inputs {years.length?`· FY ${years[latestIndex]??years.at(-1)}`:""}</h3><ul className="mt-1 text-sm">{current.inputs.map(k=>{const year=years[latestIndex]??years.at(-1),v=year===undefined?undefined:values(company,year)?.[k];return <li key={k} className="flex items-center justify-between gap-2 border-b border-line"><span>{k}</span>{year===undefined||v===undefined?<span className="py-2 text-muted">—</span>:<button className="min-h-11 text-right font-semibold text-brand hover:underline" onClick={()=>source({name:k,year,value:v,company})}>{fmt(v)}m</button>}</li>})}</ul></div></div>
  </Section>
}

export function HistoryAnalysis({companies,compare=false,values,source}:{companies:Company[];compare?:boolean}&SourceProps) {
  const [metric,setMetric]=useState("Revenue")
  const [mode,setMode]=useState("Line")
  const [period,setPeriod]=useState(5)
  const [selected,setSelected]=useState(companies.slice(0,3).map(c=>c.id))
  const active=companies.filter(c=>!compare||selected.includes(c.id))
  const availableYears=analysisYears(active)
  const sharedYears=compare?commonPeriodKeys(Object.fromEntries(active.map(c=>[c.id,analysisYears([c]).filter(year=>values(c,year)!==undefined).map(String)]))).map(Number):availableYears
  const years=(compare?sharedYears:availableYears).slice(-period)
  const unit=metricUnit(metric)
  const commonYear=years.filter(year=>active.every(c=>values(c,year)!==undefined)).at(-1)
  const compatibility=comparisonCompatibility(active.map(c=>({currency:c.currency,basis:c.basis,period:compare?String(commonYear??"no-common-year"):"trend",example:c.example})))
  const mixedCurrency=compatibility.mixedCurrency
  const mixedBasis=compatibility.mixedBasis
  const mixedSource=compatibility.mixedPreview
  const comparable=compatibility.comparable&&!(unit==="m"&&mixedCurrency)
  const series=active.map(c=>({label:c.name,values:years.map(year=>metricValue(metric,c,year,values))}))
  const allMetricCharts=metricOptions.slice(1).map(name=>{const chartUnit=metricUnit(name);const chartSeries=active.map(c=>({label:c.name,values:years.map(year=>metricValue(name,c,year,values))}));if(!chartSeries.some(s=>s.values.some(v=>v!==undefined)))return null;return <div key={name} className="min-w-0 rounded-xl border border-line p-3"><h3 className="mb-2 font-semibold">{name}</h3><Plot years={years} series={chartSeries} mode={mode} unit={chartUnit} yLabel={chartUnit==="m"?`${active[0]?.currency??""} millions`:chartUnit==="%"?"Percentage (%)":chartUnit==="×"?"Multiple (×)":name}/></div>})
  return <Section title={compare?"Comparative Analysis":"Historical Trend Analysis"} description={active.some(hasPreview)?demoMessage:"Explore the approved annual data available in this project."}>
    <div className="mb-4 grid gap-2 rounded-xl border border-line bg-canvas p-3 sm:grid-cols-3"><div><p className="text-xs font-semibold text-muted">Companies</p><p className="mt-1 text-sm font-semibold">{active.length?active.map(c=>c.symbol||c.name).join(" · "):"None selected"}</p></div><div><p className="text-xs font-semibold text-muted">Fiscal period</p><p className="mt-1 text-sm font-semibold">{years.length?`FY ${years[0]}–${years.at(-1)} · ${years.length} years`:"No common period"}</p></div><div><p className="text-xs font-semibold text-muted">Comparability</p><p className="mt-1 text-sm font-semibold">{!compare?"Single-company trend":!comparable?"Restricted · review conditions":"Compatible for selected metric"}</p></div></div>
    {compare && <fieldset className="mb-4 rounded-lg border border-line px-3 pb-2"><legend className="px-1 text-sm font-semibold">Companies in this project</legend><div className="flex flex-wrap gap-x-5">{companies.map(c=><label key={c.id} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-brand" checked={selected.includes(c.id)} disabled={!selected.includes(c.id)&&selected.length>=3} onChange={()=>setSelected(selected.includes(c.id)?selected.filter(i=>i!==c.id):[...selected,c.id])}/>{c.name}</label>)}</div><p className="text-sm text-muted">{active.length} selected · Compare up to 3 companies at a time.</p></fieldset>}
    <div className="mb-5 grid gap-3 rounded-xl border border-line bg-canvas p-3 sm:grid-cols-3"><Field label="Metric"><select className={input} value={metric} onChange={e=>setMetric(e.target.value)}>{metricOptions.map(m=><option key={m}>{m}</option>)}</select></Field><Field label="Period"><select className={input} value={period} onChange={e=>setPeriod(+e.target.value)}><option value={10}>Latest 10 fiscal years</option><option value={5}>Latest 5 fiscal years</option><option value={3}>Latest 3 fiscal years</option></select></Field><Field label="Chart style"><select className={input} value={mode} onChange={e=>setMode(e.target.value)}><option>Line</option><option>Bar</option></select></Field></div>
    {!comparable?<p role="status" className="rounded-lg bg-tint p-3 text-sm">Chart paused: {mixedSource?"illustrative and user-verified data are not plotted together.":mixedBasis?"select companies with the same reporting basis.":compatibility.mixedPeriod?"select a common fiscal period before comparing.":"select a percentage or ratio, or choose companies using one currency."} Individual values remain visible below.</p>:compare&&active.length<2?<Empty icon="compare" title="Select at least two companies" description="Choose companies in this project to compare their approved historical figures."/>:metric==="All Metrics"?<div className="grid gap-4 xl:grid-cols-2">{allMetricCharts}</div>:<Plot years={years} series={series} mode={mode} unit={unit} yLabel={unit==="m"?`${active[0]?.currency??""} millions`:unit==="%"?"Percentage (%)":unit==="×"?"Multiple (×)":metric}/> }
    {!!active.length&&!!years.length && metric!=="All Metrics"&&<div className="mt-4"><Table head={["Company",...years.map(String)]}>{active.map((c,i)=><tr key={c.id}><th scope="row" className={`${td} font-semibold`}>{c.name}<span className="block font-normal text-muted">{c.currency} · {c.basis}{c.example!==undefined?" · Illustrative":""}</span></th>{series[i].values.map((v,j)=><td key={years[j]} className="px-3 text-right">{v!==undefined&&values(c,years[j])?.[metric]!==undefined?<button className="min-h-11 text-brand underline underline-offset-4" onClick={()=>source({name:metric,year:years[j],value:v,company:c})}>{fmt(v,unit)}</button>:<span className="inline-block py-3">{fmt(v,unit)}</span>}</td>)}</tr>)}</Table></div>}
    {compare&&active.length>=2&&comparable&&(commonYear===undefined?<p className="mt-4 text-sm text-muted">No common approved year in this period. Approve matching years to see a side-by-side snapshot.</p>:<div className="mt-5 space-y-2"><h3 className="font-semibold">Side-by-side snapshot · Latest common year: FY {commonYear}</h3><Table head={["Metric",...active.map(c=>c.name)]}>{["Revenue Growth","Gross Profit Margin","Operating Profit Margin","Net Profit Margin","Return on Equity","Return on Assets","Debt-to-Equity","Current Ratio","Asset Turnover","Inventory Turnover","Operating Cash Flow"].map(name=><tr key={name}><th scope="row" className={`${td} font-semibold`}>{name}</th>{active.map(c=>{const v=metricValue(name,c,commonYear,values);return <td key={c.id} className={`${td} text-right whitespace-nowrap`}>{v!==undefined&&metricUnit(name)==="m"?`${c.currency} `:""}{fmt(v,metricUnit(name))}</td>})}</tr>)}</Table></div>)}
    <p className="mt-3 text-sm text-muted">{compare?"Check sector, currency, reporting basis and year before comparing companies. No universal ranking is applied. ":"Annual data only. Quarterly views require approved quarterly disclosures. "}Missing values are shown as gaps.</p>
  </Section>
}

const extra: Record<string,{rows:string[]; clues:string[]; note:string}> = {
  "Cost & Economics":{rows:["Cost of Sales","Materials","Energy","Employee Costs","Depreciation"],clues:["Manufacturing overheads","Fixed and variable costs","Contribution and CVP","Operating leverage and sensitivity"],note:"Disclosed costs are separate from estimates. Contribution and break-even require supportable cost behavior and volume data."},
  "Operational Analysis":{rows:["Inventory Turnover","Receivables Turnover","Asset Turnover"],clues:["Capacity utilization and production volume","Payables turnover and working capital cycle","Revenue per employee"],note:"Industry and disclosure availability determine which indicators can be evaluated."},
  "Earnings Quality":{rows:["Net Profit","Operating Cash Flow","Receivables","Inventory"],clues:["Accruals and unusual movements","Auditor opinions and qualifications","Related-party transactions","Accounting policy changes, provisions and contingent liabilities"],note:"A discrepancy is a prompt for further research, not evidence of manipulation or fraud."},
}
export function ExtraAnalysis({module,company,values,source}:{module:string;company:Company}&SourceProps) {
  const data=extra[module]
  const years=analysisYears([company]).slice(-3)
  return <Section title={module} description={data.note}>
    {years.length>0 ? <>{company.example!==undefined&&<p className={`${badge} mb-3`}>{demoMessage}</p>}<Table head={["Indicator",...years.map(String)]}>{data.rows.map(name=><tr key={name}><th scope="row" className={`${td} font-semibold`}>{name}</th>{years.map(year=>{const value=metricValue(name,company,year,values);return <td key={year} className="px-3 text-right">{value!==undefined&&values(company,year)?.[name]!==undefined?<button className="min-h-11 text-brand underline underline-offset-4" onClick={()=>source({name,year,value,company})}>{fmt(value,metricUnit(name))}</button>:<span className="inline-block py-3">{fmt(value,metricUnit(name))}</span>}</td>})}</tr>)}</Table></> : <Empty icon="statement" title="Awaiting verified inputs" description="Approve report figures to begin analyzing this company."/>}
    <h3 className="mt-5 font-bold">Disclosure checklist</h3><ul className="mt-2 space-y-2 text-sm text-muted">{data.clues.map(clue=><li key={clue} className="flex justify-between gap-3 border-b border-line pb-2"><span>{clue}</span><span className="shrink-0 font-semibold">Not available</span></li>)}</ul>
  </Section>
}

export function InvestmentIntelligence({company,values,openReports}:{company:Company;openReports:()=>void}&SourceProps) {
  const years=analysisYears([company]).filter(year=>values(company,year)!==undefined)
  const latest=years.at(-1)
  const prior=years.at(-2)
  const current=latest===undefined?undefined:values(company,latest)
  const previous=prior===undefined?undefined:values(company,prior)
  const signals:{label:string;status:"positive"|"caution"|"neutral";detail:string}[]=[]
  if(current&&previous){
    const revenueGrowth=calculateGrowth(current.Revenue,previous.Revenue)
    if(revenueGrowth.status==="calculated"&&revenueGrowth.value!==undefined)signals.push({label:"Revenue direction",status:revenueGrowth.value>0?"positive":revenueGrowth.value<0?"caution":"neutral",detail:`Revenue ${revenueGrowth.value>0?"increased":revenueGrowth.value<0?"declined":"was unchanged"} ${Math.abs(revenueGrowth.value).toFixed(1)}% versus FY ${prior}.`})
    const margin=(f:Record<string,number>)=>f.Revenue?f["Operating Profit"]/f.Revenue*100:undefined
    const nowMargin=margin(current),oldMargin=margin(previous)
    if(nowMargin!==undefined&&oldMargin!==undefined)signals.push({label:"Operating margin",status:nowMargin>oldMargin?"positive":nowMargin<oldMargin?"caution":"neutral",detail:`Operating margin moved from ${oldMargin.toFixed(1)}% to ${nowMargin.toFixed(1)}%.`})
    const debtRatio=(f:Record<string,number>)=>f["Total Assets"]?f["Total Liabilities"]/f["Total Assets"]*100:undefined
    const nowDebt=debtRatio(current),oldDebt=debtRatio(previous)
    if(nowDebt!==undefined&&oldDebt!==undefined)signals.push({label:"Liability burden",status:nowDebt<oldDebt?"positive":nowDebt>oldDebt?"caution":"neutral",detail:`Total liabilities / assets moved from ${oldDebt.toFixed(1)}% to ${nowDebt.toFixed(1)}%.`})
    if(current["Operating Cash Flow"]!==undefined&&current["Net Profit"]!==undefined)signals.push({label:"Cash conversion",status:current["Operating Cash Flow"]>=current["Net Profit"]?"positive":"caution",detail:current["Operating Cash Flow"]>=current["Net Profit"]?"Operating cash flow is at least as high as net profit in the latest year.":"Operating cash flow is below net profit in the latest year; investigate working-capital movements and accruals."})
  }
  const positive=signals.filter(s=>s.status==="positive").length
  const caution=signals.filter(s=>s.status==="caution").length
  const profile=signals.length===0?"Insufficient data":positive>caution?"More positive signals":caution>positive?"More caution signals":"Mixed signals"
  return <Section title="Investment Intelligence" description="A structured synthesis of reported financial trends and risks. This is a research aid, not a personalized investment recommendation.">
    {company.example!==undefined&&<p className={`${badge} mb-3`}>{demoMessage}</p>}
    {!years.length?<Empty icon="statement" title="No approved financial figures" description="Approve a report before generating evidence-based financial insights." action={<button className={primary} onClick={openReports}>Review reports</button>}/>:<>
      <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-line bg-canvas p-4"><p className="text-sm text-muted">Financial profile · FY {latest}</p><h3 className="mt-1 text-xl font-bold">{profile}</h3><p className="mt-2 text-sm text-muted">{signals.length? `${positive} positive · ${caution} caution · ${signals.length-positive-caution} neutral signals`:"More comparative periods are needed."}</p></div><div className="rounded-xl border border-line bg-canvas p-4"><p className="text-sm text-muted">Investment opportunity</p><h3 className="mt-1 text-xl font-bold">Not yet assessable</h3><p className="mt-2 text-sm text-muted">Valuation models and market-price inputs are not implemented yet. Financial performance alone cannot establish whether a share is attractively priced.</p></div></div>
      <div className="mt-5"><h3 className="font-bold">Financial strengths and warning signals</h3>{signals.length?<div className="mt-3 grid gap-2 sm:grid-cols-2">{signals.map(s=><div key={s.label} className="rounded-lg border border-line p-3"><div className="flex items-center justify-between gap-2"><span className="font-semibold">{s.label}</span><span className={badge}>{s.status==="positive"?"Positive":s.status==="caution"?"Review":"Neutral"}</span></div><p className="mt-2 text-sm text-muted">{s.detail}</p></div>)}</div>:<p className="mt-2 text-sm text-muted">The current dataset does not contain enough comparable periods and inputs to form directional signals.</p>}</div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2"><div className="rounded-xl border border-line p-4"><h3 className="font-bold">What could support an investment case?</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted"><li>Sustained revenue growth accompanied by stable or improving margins.</li><li>Cash generation that supports reported earnings.</li><li>Manageable leverage and sufficient liquidity across periods.</li><li>A valuation that offers an adequate margin of safety.</li></ul></div><div className="rounded-xl border border-line p-4"><h3 className="font-bold">What needs further investigation?</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted"><li>Declining revenue or weakening operating margins.</li><li>Rising liabilities relative to assets.</li><li>Operating cash flow persistently below net profit.</li><li>Valuation, sector outlook, governance, competitive position and material risks.</li></ul></div></div>
      <p className="mt-4 rounded-lg bg-canvas p-3 text-sm text-muted">Current conclusion: ${profile} based on the available financial signals. A buy/avoid assessment is deliberately withheld until valuation, market price, sector context and qualitative risks can be assessed. Signals are simple period-to-period observations, not sector-adjusted thresholds.</p>
    </>}
  </Section>
}

export function Methodologies(){
  const [query,setQuery]=useState("")
  const list=ratios.filter(r=>`${r.name} ${r.group}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <Section title="Metric library" description="Definitions, required inputs and limitations for the analytical framework."><Field label="Find a methodology"><input className={input} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search ratios or categories"/></Field><div className="mt-4 divide-y divide-line">{list.map(r=><details key={r.name} className="py-1"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{r.name} <span className="ml-2 font-normal text-muted">{r.group}</span></summary><div className="space-y-2 pb-4 pl-4 text-sm text-muted"><p>{r.interpretation}</p><p><strong className="text-ink">Formula:</strong> {r.expression}{r.unit==="%"?" × 100":""}</p><p><strong className="text-ink">Required inputs:</strong> {r.inputs.join(", ")}</p><p><strong className="text-ink">Limitations:</strong> Compare like reporting periods and accounting bases. Missing inputs or a zero denominator produce no value.</p></div></details>)}</div>{!list.length&&<Empty icon="search" title="No matching methodologies" description="Try another metric or category."/>}</Section>
}

export function projectValues(overrides:Record<string,number>):SourceProps["values"] {
  return (company,year)=>{
    const figures=financials(company,year)
    return figures ? Object.fromEntries(Object.entries(figures).map(([name,value])=>[name,overrides[`${company.id}:${year}:${name}`]??value])) : undefined
  }
}
