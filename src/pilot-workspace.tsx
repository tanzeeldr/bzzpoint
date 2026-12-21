import { useState } from "react"
import { approved, fmt, id, pilotYears, resolveCitation } from "./research-data"
import type { Citation, Company, Conclusion, Project } from "./research-data"
import { badge, button, Empty, Field, Icon, input, primary, Section, statusBadge, Table, td } from "./research-ui"
import { Select } from "./select"
import { elapsedLabel } from "./report-workspace"

export function PilotProgress({project,companies,openCompany,openCompare,openThesis}:{project:Project;companies:Company[];openCompany:(c:Company)=>void;openCompare:()=>void;openThesis:()=>void}){
  const reports=companies.slice(0,3).flatMap(c=>c.reports.filter(r=>pilotYears.includes(+r.year)&&approved(r)&&!r.preview))
  const stats=reports.flatMap(r=>r.review?[r.review]:[])
  const suggestions=stats.reduce((sum,r)=>sum+r.suggested,0)
  const corrected=stats.reduce((sum,r)=>sum+r.corrected,0)
  const claims=(project.conclusions??[]).filter(c=>c.text.trim())
  const cited=claims.filter(c=>c.citations.some(ref=>resolveCitation(ref,companies))).length
  const coverage=companies.slice(0,3).reduce((sum,c)=>sum+pilotYears.filter(y=>c.reports.some(r=>+r.year===y&&approved(r)&&!r.preview)).length,0)
  const metrics=[["Report coverage",`${coverage} / 15`],["Suggestions corrected", suggestions?`${corrected} / ${suggestions}`:"—"],["Avg. review time",stats.length?elapsedLabel(stats.reduce((sum,r)=>sum+r.seconds,0)/stats.length):"—"],["Key conclusions cited",`${cited} / ${claims.length}`]]
  return <Section title="Cement pilot scorecard" description="Track report coverage, verification quality and evidence-backed conclusions across the three-company pilot." action={<span className={badge}>{coverage===15?"Report coverage complete":"Research pilot"}</span>}>
    <div className="mb-3 grid gap-2 sm:grid-cols-3"><div className="rounded-lg bg-canvas p-3"><p className="text-xs font-semibold text-muted">1 · Verify disclosures</p><p className="mt-1 text-sm font-semibold">{coverage} of 15 reports approved</p></div><div className="rounded-lg bg-canvas p-3"><p className="text-xs font-semibold text-muted">2 · Review extraction</p><p className="mt-1 text-sm font-semibold">{suggestions?corrected+" of "+suggestions+" suggestions corrected":"No suggestions recorded"}</p></div><div className="rounded-lg bg-canvas p-3"><p className="text-xs font-semibold text-muted">3 · Build thesis</p><p className="mt-1 text-sm font-semibold">{cited} of {claims.length} conclusions cited</p></div></div>
    <dl className="mb-4 grid grid-cols-2 gap-2 xl:grid-cols-4">{metrics.map(([label,value])=><div key={label} className="min-w-0 rounded-lg border border-line bg-canvas p-3"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-xl font-bold tabular-nums">{value}</dd></div>)}</dl>
    <div className="mb-4 rounded-xl border border-line bg-canvas p-3"><div className="mb-2 flex flex-wrap justify-between gap-2 text-sm"><span className="font-semibold">Verified report coverage</span><span className="text-muted">{15-coverage} {15-coverage===1?"report":"reports"} remaining</span></div><progress max={15} value={coverage} aria-label="Approved, non-preview pilot reports" className="block w-full accent-brand"/></div>
    <Table head={["Company",...pilotYears.map(String),"Action"]}>{companies.slice(0,3).map(c=><tr key={c.id}><th scope="row" className={`${td} min-w-32 font-semibold`}>{c.name}<span className="mt-1 block font-normal text-muted">{c.symbol}</span></th>{pilotYears.map(year=>{const reports=c.reports.filter(r=>+r.year===year&&!r.preview);const done=reports.some(approved), r=reports[0];return <td key={year} className={`${td} text-right whitespace-nowrap`}><span className={statusBadge(done?"good":r?"pending":"neutral")}>{done?"Approved":r?.stage===4?"In review":r?.stage===-1?"Retry needed":r?"Selected":"Missing"}</span></td>})}<td className="px-3 text-right"><button className="min-h-11 whitespace-nowrap font-semibold text-brand hover:underline" onClick={()=>openCompany(c)}>Open reports</button></td></tr>)}</Table>
    <p className="mt-3 text-sm text-muted">Preview figures don’t count toward the pilot. Review time counts time with the verification view visible; a correction is a suggested value changed or cleared before approval.</p>
    <div className="mt-3 flex flex-wrap gap-2"><button className={button} onClick={openCompare}>Compare companies</button><button className={primary} onClick={openThesis}>Draft cited thesis</button></div>
  </Section>
}

export function Conclusions({project,companies,change,openSource}:{project:Project;companies:Company[];change:(items:Conclusion[])=>void;openSource:(citation:Citation)=>void}){
  const list=project.conclusions??[]
  const evidence=companies.flatMap(c=>c.reports.filter(r=>approved(r)&&!r.preview).flatMap(r=>Object.entries(r.figures??{}).filter(([,e])=>Number.isInteger(e.page)&&e.page!>0).map(([metric,e])=>({company:c,report:r,citation:{companyId:c.id,reportId:r.id,metric,page:e.page!,value:e.value}}))))
  const valid=list.filter(item=>item.text.trim()&&item.citations.some(c=>resolveCitation(c,companies))).length
  return <Section title="Key conclusions & evidence" description="Log the thesis’s key claims and attach approved figures with PDF page references. Coverage checks that citations still match the approved dataset, not that a claim is proven." action={<button className={primary} onClick={()=>change([...list,{id:id(),text:"",citations:[]}])}>Add conclusion</button>}>
    <p className={`${badge} mb-3`}>{valid} of {list.filter(i=>i.text.trim()).length} written conclusions cited</p>
    {!list.length&&<Empty icon="target" title="No conclusions yet" description="Add a key claim, then attach approved figures with page references so you can trace it back to the report."/>}
    <ol className="space-y-3">{list.map((item,i)=><li key={item.id}>
      <ConclusionEditor item={item} index={i} evidence={evidence} companies={companies} edit={next=>change(list.map(c=>c.id===item.id?next:c))} openSource={openSource}/>
    </li>)}</ol>
  </Section>
}

function ConclusionEditor({item,index,evidence,companies,edit,openSource}:{item:Conclusion;index:number;evidence:{company:Company;report:Company["reports"][number];citation:Citation}[];companies:Company[];edit:(next:Conclusion)=>void;openSource:(c:Citation)=>void}){
  const [selected,setSelected]=useState("")
  const key=(c:Citation)=>`${c.companyId}:${c.reportId}:${c.metric}`
  const available=evidence.filter(e=>!item.citations.some(c=>key(c)===key(e.citation)&&!!resolveCitation(c,companies)))
  return <div className="space-y-3 rounded-xl border border-line bg-canvas p-4">
    <p className={statusBadge(item.citations.some(c=>resolveCitation(c,companies))?"good":item.citations.length?"pending":"neutral")}><Icon name="shield" size={14}/>{item.citations.some(c=>resolveCitation(c,companies))?"Evidence attached":item.citations.length?"Evidence needs review":"No evidence attached"}</p>
    <Field label={`Conclusion ${index+1}`}><textarea className={input} rows={2} value={item.text} onChange={e=>edit({...item,text:e.target.value})} placeholder="What does your analysis support?"/></Field>
    {!!available.length?<div className="flex flex-wrap items-end gap-2"><div className="min-w-0 flex-[1_1_14rem]"><Field label="Approved evidence"><Select className={input} value={selected} onChange={setSelected} placeholder="Select a company, year and metric" options={[{value:"",label:"Select a company, year and metric"},...available.map(({company,report,citation})=>({value:key(citation),label:`${company.symbol||company.name} · FY ${report.year} · ${citation.metric} · p. ${citation.page}`}))]}/></Field></div><button className={button} disabled={!available.some(e=>key(e.citation)===selected)} onClick={()=>{const next=available.find(e=>key(e.citation)===selected);if(next){edit({...item,citations:[...item.citations.filter(c=>key(c)!==selected),next.citation]});setSelected("")}}}>Attach citation</button></div>:<p className="text-sm text-muted">{evidence.length?"All available sources are attached.":"Approve real report figures with PDF page references to add citations."}</p>}
    {!!item.citations.length&&<ul className="divide-y divide-line">{item.citations.map(c=>{const current=resolveCitation(c,companies);return <li key={key(c)} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><div>{current?<button className="min-h-11 text-left font-semibold text-brand hover:underline" onClick={()=>openSource(c)}>{current.company.name} · FY {current.report.year} · {c.metric} · p. {c.page}</button>:<p className="font-semibold">{c.metric} · Source changed or removed; reattach evidence</p>}{current&&<p className="break-all text-muted">{current.report.name} · {current.company.currency} {fmt(c.value)}m</p>}</div><button className={button} aria-label={`Remove ${c.metric} citation`} onClick={()=>edit({...item,citations:item.citations.filter(v=>key(v)!==key(c))})}>Remove</button></li>})}</ul>}
  </div>
}
