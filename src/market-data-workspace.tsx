import { useMemo,useState } from "react"
import type { Company } from "./research-data"
import { badge,button,card,Field,input,Section,Table,td } from "./research-ui"
import { marketSummary,parseMarketDataCsv } from "./market-data"
import type { MarketBar,ParsedMarketBar } from "./market-data"
import { fmt } from "./research-data"
type Props={company:Company;update:(company:Company,label?:string)=>void}
export function MarketDataWorkspace({company,update}:Props){
 const [sourceName,setSourceName]=useState("")
 const [sourceUrl,setSourceUrl]=useState("")
 const [licenseConfirmed,setLicenseConfirmed]=useState(false)
 const [parsed,setParsed]=useState<ParsedMarketBar[]>([])
 const [errors,setErrors]=useState<string[]>([])
 const [filename,setFilename]=useState("")
 const records=company.marketData??[]
 const summary=useMemo(()=>marketSummary(records),[records])
 async function readFile(file?:File){
  if(!file)return
  setFilename(file.name);setParsed([]);setErrors([])
  if(file.size>5*1024*1024){setErrors(["CSV exceeds the 5 MiB import limit."]);return}
  if(!file.name.toLowerCase().endsWith(".csv")){setErrors(["Choose a CSV file."]);return}
  try{const result=parseMarketDataCsv(await file.text());setParsed(result.records);setErrors(result.errors)}catch{setErrors(["The selected file could not be read."])}
 }
 function importRows(){
  if(!sourceName.trim()||!licenseConfirmed||!parsed.length||errors.length)return
  let url:string|undefined
  if(sourceUrl.trim()){try{const parsedUrl=new URL(sourceUrl);if(!["http:","https:"].includes(parsedUrl.protocol))throw new Error();url=parsedUrl.toString()}catch{setErrors(["Source URL must be a valid HTTP or HTTPS URL."]);return}}
  const importedAt=new Date().toISOString()
  const existing=new Set(records.map(r=>r.date))
  const next:MarketBar[]=parsed.filter(r=>!existing.has(r.date)).map(r=>({...r,currency:company.currency||"PKR",sourceName:sourceName.trim(),sourceUrl:url,importedAt}))
  if(!next.length){setErrors(["All dates in this file already exist. No rows were imported."]);return}
  update({...company,marketData:[...records,...next].sort((a,b)=>a.date.localeCompare(b.date))},next.length+" market-data observations imported")
  setParsed([]);setFilename("");setErrors([])
 }
 const recent=[...records].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20)
 return <div className="space-y-4">
  <Section title="Company market data" description="Import your own licensed or otherwise authorized end-of-day price history. This does not connect to a live market feed.">
   <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[[ "Latest close",summary?.latest.close," "+company.currency],["Daily change",summary?.changePercent,"%"],["Year high",summary?.yearHigh," "+company.currency],["Year low",summary?.yearLow," "+company.currency]].map(([label,value,unit])=><article key={String(label)} className={card+" p-3"}><p className="text-xs font-semibold text-muted">{label}</p><p className="mt-1 text-xl font-bold">{typeof value==="number"?fmt(value,String(unit)):"—"}</p></article>)}</div>
   <p className="text-xs text-muted">{summary?summary.observations+" observations · Latest: "+summary.latest.date+" · Source: "+summary.latest.sourceName:"No market observations imported yet."}</p>
  </Section>
  <Section title="Import historical OHLCV data" description="Bring in authorized historical price observations. Review the file and source details before importing them into this company dataset.">
   <ol className="mb-4 grid gap-2 text-sm sm:grid-cols-3"><li className="rounded-lg bg-canvas p-3"><strong className="block">1. Identify source</strong><span className="text-muted">Provider and documentation</span></li><li className="rounded-lg bg-canvas p-3"><strong className="block">2. Select CSV</strong><span className="text-muted">date, open, high, low, close, volume</span></li><li className="rounded-lg bg-canvas p-3"><strong className="block">3. Review & import</strong><span className="text-muted">Resolve errors and confirm rights</span></li></ol>
   <div className="grid gap-3 sm:grid-cols-2"><Field label="Data source / provider"><input className={input} value={sourceName} onChange={e=>setSourceName(e.target.value)} placeholder="Name of your licensed data source"/></Field><Field label="Source documentation URL (optional)"><input className={input} value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} placeholder="https://…"/></Field></div>
   <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 accent-brand" checked={licenseConfirmed} onChange={e=>setLicenseConfirmed(e.target.checked)}/> I confirm I have the rights to use this data in my private research workspace.</label>
   <div className="flex flex-wrap items-center gap-3"><label className={button+" cursor-pointer"}>Choose CSV<input className="sr-only" type="file" accept=".csv,text/csv" onChange={e=>{void readFile(e.target.files?.[0]);e.target.value=""}}/></label>{filename&&<span className="text-sm text-muted">{filename} · {parsed.length} valid rows</span>}</div>
   {!!errors.length&&<div role="alert" className="rounded-lg border border-[#efd6a9] bg-[#fff5e4] p-3 text-sm text-[#68410d]"><p className="font-semibold">Fix these import issues before importing:</p><ul className="mt-1 list-disc pl-5">{errors.slice(0,12).map((e,i)=><li key={i}>{e}</li>)}</ul>{errors.length>12&&<p className="mt-1">And {errors.length-12} more issue(s).</p>}</div>}
   {!!parsed.length&&<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas p-3"><p className="text-sm">{parsed.length} valid rows ready · {records.length} existing rows</p><button className={button} disabled={!sourceName.trim()||!licenseConfirmed||!!errors.length} onClick={importRows}>Import {parsed.length} rows</button></div>}
  </Section>
  <Section title={`Imported price history · ${records.length} observations`} description="Market observations remain separate from approved financial-statement figures. The latest 20 records are shown below.">
   {recent.length?<Table head={["Date","Open","High","Low","Close","Volume","Source"]}>{recent.map(row=><tr key={row.date}><th scope="row" className={td}>{row.date}</th><td className={td+" text-right"}>{fmt(row.open)}</td><td className={td+" text-right"}>{fmt(row.high)}</td><td className={td+" text-right"}>{fmt(row.low)}</td><td className={td+" text-right font-semibold"}>{fmt(row.close)}</td><td className={td+" text-right"}>{fmt(row.volume)}</td><td className={td+" text-right"}>{row.sourceName}</td></tr>)}</Table>:<p className="text-sm text-muted">Import a source file to populate historical price observations.</p>}
  </Section>
  <p className="text-xs leading-relaxed text-muted">BizPoint does not scrape or redistribute PSX market data. Imported observations retain their source name, URL, currency and import timestamp. Check the data provider's licence before sharing exports or using the data commercially.</p>
 </div>
}
