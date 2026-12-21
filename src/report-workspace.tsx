import { useEffect, useRef, useState } from "react"
import type { ComponentType } from "react"
import { approved, balanceCheck, fmt, id, previewFigures, reviewGroups, suggestBatchYears, verifiedReview } from "./research-data"
import type { Company, Evidence, Report } from "./research-data"
import { extractReport, prefillFigures } from "./report-extraction"
import { nextDatasetVersion, validateDataset } from "./data-governance"
import { badge, button, card, Dialog, Empty, Field, Icon, iconTile, input, primary, Section, statusBadge, Tabs } from "./research-ui"
import { Select } from "./select"
import { PdfReview } from "./pdf-review"
import { useProgressiveAuth } from "./auth-context"
import { validateFinancialPeriod } from "./financial-intelligence"

const selectedFiles=new Map<string,File>()
const reviewSeconds=new Map<string,number>()
export const yearValid=(value:string)=>/^\d{4}$/.test(value)&&+value>=1900&&+value<=2100
export const newReports=(files:File[])=>files.filter(f=>f.type==="application/pdf"||f.name.toLowerCase().endsWith(".pdf")).map(f=>{
  const key=id()
  selectedFiles.set(key,f)
  return {id:key,name:f.name,year:f.name.match(/20\d{2}/g)?.at(-1)??"",periodType:"annual" as const,stage:0}
})
const scales:Record<string,number>={Units:1e-6,Thousands:1e-3,Millions:1,Billions:1e3}
const stateLabel=(r:Report)=>r.stage===7?"Superseded":approved(r)?"Approved":r.id.startsWith("sample-")&&r.stage===6?"Illustrative":r.stage===4?"Needs review":r.stage===-1?"Retry needed":"Ready to process"
const byYear=(a:Report,b:Report)=>Number(b.year)-Number(a.year)
type Batch = { ids:string[]; completed:number; current:string; preview:boolean; done:number; total:number; failed:number }
export function Documents({company,update,go,Picker,sourceReport,sourcePage}:{company:Company;update:(company:Company,label?:string)=>void;go:(module:string)=>void;Picker:ComponentType<{onFiles:(files:File[])=>void;compact?:boolean}>;sourceReport?:string;sourcePage?:number}){
  const auth=useProgressiveAuth()
  const [activeId,setActive]=useState(company.reports.find(r=>r.id===sourceReport)?.id??company.reports.find(r=>!approved(r)&&!r.id.startsWith("sample-"))?.id??company.reports[0]?.id??"")
  const [page,setPage]=useState(sourcePage||1)
  const [selectedMetric,setSelectedMetric]=useState("")
  const [,refreshFile]=useState(0)
  const [deleteId,setDelete]=useState("")
  const [batch,setBatch]=useState<Batch|null>(null)
  const [group,setGroup]=useState(Object.keys(reviewGroups)[0])
  const [attest,setAttest]=useState(false)
  const [warningAttest,setWarningAttest]=useState(false)
  const alive=useRef(true), review=useRef<HTMLDivElement>(null), sourcePanel=useRef<HTMLDivElement>(null)
  const snapshot=useRef(company), activeKey=useRef(activeId), lock=useRef(false)
  snapshot.current=company
  useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
  const active=company.reports.find(r=>r.id===activeId)
  const isReviewing=active?.stage===4&&!active.preview
  const elapsed=useRef<()=>number>(()=>0)
  useEffect(()=>{
    if(!isReviewing)return
    let start=document.hidden?null:performance.now()
    let total=reviewSeconds.get(activeId)??0
    const read=()=>total+(start===null?0:(performance.now()-start)/1000)
    const visibility=()=>{total=read();start=document.hidden?null:performance.now()}
    elapsed.current=read
    document.addEventListener("visibilitychange",visibility)
    return()=>{reviewSeconds.set(activeId,read());elapsed.current=()=>0;document.removeEventListener("visibilitychange",visibility)}
  },[activeId,isReviewing])
  const figures=active?.figures??{}
  const check=balanceCheck(figures)
  const count=Object.keys(figures).length
  const conflictingApproved=!!active&&company.reports.some(r=>r.id!==active.id&&r.year===active.year&&approved(r)&&!r.preview)
  const conflict=conflictingApproved&&!active?.restated
  const validation=active&&active.stage===4&&!active.preview?validateDataset(active,company.reports):undefined
  const amend=(r:Report,label?:string)=>{
    const latest=snapshot.current
    const next={...latest,reports:latest.reports.map(item=>item.id===r.id?r:item)}
    snapshot.current=next
    update(next,label)
  }
  function select(key:string){activeKey.current=key;setActive(key);setPage(1);setSelectedMetric("");setAttest(false);setWarningAttest(false);setGroup(Object.keys(reviewGroups)[0])}
  function showSource(name:string,entry?:Evidence){
    setSelectedMetric(name)
    if(entry?.page)setPage(entry.page)
  }
  function attachSource(file:File){
    if(!active)return
    auth.requireFiles([file],files=>{const selected=files[0];if(!selected)return;selectedFiles.set(active.id,selected);refreshFile(value=>value+1)})
  }
  function setFigure(name:string,entry?:Evidence){
    if(!active)return
    const next={...figures}
    if(entry)next[name]=entry
    else delete next[name]
    amend({...active,figures:next});setAttest(false);setWarningAttest(false)
  }
  const pending=company.reports.filter(r=>r.stage<4&&!r.id.startsWith("sample-"))
  const reading=!!batch?.current
  const nextReview=company.reports.filter(r=>r.stage===4&&r.id!==activeId).sort(byYear)[0]
  const readyCount=company.reports.filter(r=>r.stage===4).length
  async function run(reports:Report[],preview:boolean){
    if(!reports.length||lock.current)return
    lock.current=true
    const queue=(preview?suggestBatchYears(reports,company.reports):[...reports]).sort(byYear)
    let state:Batch={ids:queue.map(r=>r.id),completed:0,current:queue[0].id,preview,done:0,total:0,failed:0}
    setBatch(state)
    if(!snapshot.current.reports.some(r=>r.id===activeKey.current&&r.stage===4))select(queue[0].id)
    try {
      for(const r of queue){
        if(!alive.current)return
        state={...state,current:r.id,done:0,total:0};setBatch(state)
        let result:Report
        if(preview){
          await new Promise(resolve=>setTimeout(resolve,160))
          result={...r,stage:4,preview:true,issue:undefined,scale:"Millions",candidates:undefined,figures:previewFigures(company,+r.year)}
          const previewFile=selectedFiles.get(r.id)
          if(previewFile){try{await auth.cleanupFiles([previewFile])}catch{result={...r,stage:-1,issue:"The temporary cloud PDF could not be deleted. Reattach the report to retry cleanup."}}}
        }else{
          const file=selectedFiles.get(r.id)
          try{
            if(!file)throw new Error("missing")
            const candidates=await extractReport(file,(done,total)=>{if(alive.current)setBatch({...state,done,total})})
            result={...r,stage:4,preview:false,candidates,figures:prefillFigures(candidates,r.figures,r.year),issue:Object.keys(candidates).length?undefined:"No matching text rows were found. Check the report and enter its figures manually."}
          }catch{
            state={...state,failed:state.failed+1}
            result={...r,stage:-1,issue:file?"This PDF could not be read. Try an unlocked, text-based copy or enter figures manually.":"Reattach this PDF to retry extraction."}
          }finally{
            if(file){
              try{await auth.cleanupFiles([file])}
              catch{result={...r,stage:-1,issue:"Extraction finished but the temporary cloud PDF could not be deleted. Reattach the report to retry cleanup."};state={...state,failed:state.failed+1}}
            }
          }
        }
        if(!alive.current)return
        amend(result,result.stage===-1?"Report extraction needs attention":preview?"Preview figures prepared":"PDF extraction completed")
        state={...state,completed:state.completed+1}
        setBatch(state)
        if(r.id===activeKey.current&&result.stage===-1){
          const next=state.ids.slice(state.completed)[0]
          if(next)select(next)
        }
      }
    }finally{
      lock.current=false
      if(alive.current)setBatch({...state,current:""})
    }
  }
  const periodValidation=active?.periodType&&active.periodStart&&active.periodEnd
    ?validateFinancialPeriod({type:active.periodType,start:active.periodStart,end:active.periodEnd,fiscalYear:active.year?Number(active.year):undefined})
    :{valid:false,errors:["Select a reporting period and enter its start and end dates."]}
  function approve(){
    if(!active||!yearValid(active.year)||!active.scale||!count||!periodValidation.valid)return
    if(active.preview){
      amend({...active,stage:6,review:undefined,candidates:undefined,preview:true},"Illustrative preview prepared")
      if(nextReview){select(nextReview.id);requestAnimationFrame(()=>review.current?.focus())}
      return
    }
    if(!validation?.passed||!attest||validation.warningCount>0&&!warningAttest||conflict)return
    const factor=scales[active.scale]
    const normalized=Object.fromEntries(Object.entries(figures).map(([name,entry])=>[name,{...entry,value:entry.value*factor}]))
    const finalValidation=validateDataset({...active,figures:normalized},company.reports)
    if(!finalValidation.passed||finalValidation.warningCount>0&&!warningAttest)return
    const metrics=verifiedReview(elapsed.current(),prefillFigures(active.candidates??{}, {},active.year),figures)
    const version=nextDatasetVersion(active,normalized,finalValidation)
    const nextReports=company.reports.map(report=>{
      if(report.id===active.id)return {...active,stage:6,preview:false,review:metrics,candidates:undefined,figures:normalized,versions:[...(active.versions??[]),version]}
      if(active.restated&&report.id!==active.id&&report.year===active.year&&approved(report)&&!report.preview){
        const legacyVersions=report.versions?.length?report.versions:[nextDatasetVersion(report,report.figures??{},validateDataset({...report,restated:true},company.reports))]
        return {...report,stage:7,supersededBy:active.id,versions:legacyVersions}
      }
      return report
    })
    const nextCompany={...company,reports:nextReports}
    snapshot.current=nextCompany
    update(nextCompany,`FY ${active.year} dataset v${version.versionNumber} approved`)
    setAttest(false);setWarningAttest(false)
    if(nextReview){select(nextReview.id);requestAnimationFrame(()=>review.current?.focus())}
  }
  const currentStep=active?.stage===4?2:active?.stage===6?3:reading?1:0
  return <div className="space-y-4">
    <section className={`${card} p-3 sm:p-4`} aria-label="Report workflow"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-bold">From annual report to usable research data</p><p className="text-xs text-muted">{company.reports.length} reports · {pending.length} to extract · {readyCount} to verify</p></div><ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">{["Add reports","Extract text","Verify figures","Analyze"].map((step,i)=><li key={step} aria-current={i===currentStep?"step":undefined} className={`flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-2 text-sm font-semibold ${i===currentStep?"border-[#e4d9fb] bg-tint text-brand-deep":"border-transparent text-muted"}`}><span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs ${i===currentStep?"bg-brand text-white":i<currentStep?"bg-[#e5f5ed] text-[#1b5c43]":"bg-canvas"}`}>{i<currentStep?<Icon name="check" size={14}/>:i+1}</span>{step}</li>)}</ol></section>
    <div className={`grid items-start gap-4 ${isReviewing?"":"xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"}`}>
      <Section title="1. Report library" description="Add annual reports here. BizPoint reads PDFs locally; reattach a file after reload if you need to extract it again." action={<span className={badge}>{company.reports.length} {company.reports.length===1?"report":"reports"}</span>}>
        <Picker compact onFiles={files=>{auth.requireFiles(files,readyFiles=>{const added=newReports(readyFiles).sort(byYear);if(added.length){const current=snapshot.current;const next={...current,reports:[...current.reports,...added]};snapshot.current=next;update(next,"Reports selected");if(!reading)select(added[0].id)}})}}/>
        {!!pending.length&&!reading&&<div className="mt-3 flex flex-wrap gap-2"><button className={primary} onClick={()=>run(pending,false)}><Icon name="statement" size={17}/> Extract all from PDFs ({pending.length})</button><button className={button} onClick={()=>run(pending,true)}>Prepare all for preview</button></div>}
        {batch&&<div className="mt-3 space-y-1.5 rounded-lg border border-line bg-canvas p-3"><p role="status" className="text-sm font-semibold">{batch.completed} of {batch.ids.length} processed{batch.failed?` · ${batch.failed} need attention`:""}</p><progress max={batch.ids.length} value={batch.completed} aria-label="Reports processed" className="block w-full accent-brand"/>{reading&&<p className="text-sm text-muted">You can review completed reports while the queue runs. Keep this view open to finish processing.</p>}</div>}
        {!!readyCount&&<p className="mt-3 text-sm font-semibold text-brand-deep">{readyCount} ready for review</p>}
        {!company.reports.length?<p className="mt-4 text-sm text-muted">Add one or more reports to get started.</p>:<ul className={`mt-3 space-y-1 ${isReviewing?"max-h-52 overflow-y-auto p-1":""}`}>{[...company.reports].sort(byYear).map(r=>{
          const duplicate=r.year&&company.reports.some(other=>other.id!==r.id&&other.year===r.year&&other.stage!==7)
          const queued=reading&&batch.ids.indexOf(r.id)>=batch.completed
          return <li key={r.id}><button aria-pressed={activeId===r.id} className={`flex min-h-12 w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-sm ${activeId===r.id?"border-[#bca7e0] bg-tint":"border-transparent hover:bg-canvas"}`} onClick={()=>select(r.id)}><span className={iconTile}><Icon name="statement" size={17}/></span><span className="min-w-0 flex-1"><span className="block break-words font-semibold">{r.name}</span><span className="mt-1 flex flex-wrap items-center gap-1.5 text-muted">{r.year&&<span>FY {r.year}</span>}<span className={statusBadge(approved(r)&&!r.preview?"good":r.stage===4||r.stage===-1?"pending":"neutral")}>{batch?.current===r.id&&queued?(batch.preview?"Preparing":"Reading"):queued?"Queued":r.preview&&approved(r)?"Preview approved":stateLabel(r)}</span>{duplicate&&<span>Same fiscal year</span>}{r.stage===7&&<span>Superseded</span>}</span></span><Icon name="next" size={15}/></button></li>
        })}</ul>}
      </Section>
      <Section title={active?.stage===4?"3. Verify financial figures":active?.stage===6?"Dataset approved":"2. Extract and prepare report data"} description={active?.name??"Choose a report to see the next step."} action={active&&!reading&&!active.id.startsWith("sample-")?<button className={button} onClick={()=>setDelete(active.id)}>Remove report</button>:undefined}>
        <div ref={review} tabIndex={-1}>
        {!active?<Empty icon="upload" title="Start with your annual reports" description="Add one year or several, then prepare a batch for review."/>:active.stage===6&&(approved(active)||active.id.startsWith("sample-"))?<div className="space-y-4"><p className={badge}><Icon name="check" size={14}/>{active.preview?"Approved for preview":stateLabel(active)}</p><p className="text-sm text-muted">{approved(active)?`${count} figures for FY ${active.year}. Values feed into statements, ratios, trends, and comparisons in every project linked to this company.`:"This example report demonstrates analysis without a source PDF."}</p>{approved(active)&&!active.preview&&<div className="rounded-xl border border-line bg-canvas p-3"><p className="text-sm font-semibold">Approved dataset versions</p>{(active.versions??[]).length?<ul className="mt-2 space-y-2">{(active.versions??[]).slice().reverse().map(v=><li key={v.id} className="border-t border-line pt-2 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><strong>Version {v.versionNumber}</strong><span className={badge}>{v.approvalMethod} approval</span></div><p className="mt-1 text-xs text-muted">{new Date(v.approvedAt).toLocaleString()} · Policy {v.policyVersion} · {Object.keys(v.figures).length} figures · {v.validation.warningCount} warnings</p></li>)}</ul>:<p className="mt-1 text-xs text-muted">Legacy approval. Version snapshots begin with the next corrected approval.</p>}<button className={button+" mt-3"} onClick={()=>{amend({...active,stage:4,preview:false,restated:false,figures:{...(active.figures??{})},candidates:undefined},"Correction review opened");setAttest(false);setWarningAttest(false)}}>Create corrected dataset version</button></div>}{active.review&&<p className="text-sm text-muted">{active.review.corrected} of {active.review.suggested} suggested values corrected · {elapsedLabel(active.review.seconds)} review time · {active.review.sourced} figures with page references</p>}<div className="flex flex-wrap gap-2">{nextReview&&<button className={primary} onClick={()=>{select(nextReview.id);requestAnimationFrame(()=>review.current?.focus())}}>Review next report <Icon name="arrow" size={16}/></button>}<button className={nextReview?button:primary} onClick={()=>go("Financial Statements")}>Open financial statements</button><button className={button} onClick={()=>go("Ratio Analysis")}>View ratios</button><button className={button} onClick={()=>go("Trend Analysis")}>View trends</button></div>{approved(active)&&!active.preview&&<PdfReview key={active.id} file={selectedFiles.get(active.id)} page={page} setPage={setPage} attach={attachSource}/>}</div>:active.stage===4?<div className={`grid items-start gap-4 ${isReviewing?"lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)]":""}`}>
          {isReviewing&&<div ref={sourcePanel} tabIndex={-1} className="min-w-0 self-start lg:sticky lg:top-4"><PdfReview key={active.id} file={selectedFiles.get(active.id)} page={page} setPage={setPage} attach={attachSource}/></div>}
          <div className="min-w-0 space-y-4">
          <div className={`flex items-start gap-2 rounded-xl border p-3 text-sm leading-relaxed ${active.preview?"border-[#efd6a9] bg-[#fff5e4] text-[#68410d]":"border-line bg-canvas text-ink"}`}><Icon name={active.preview?"info":"shield"} size={17}/><p>{active.preview?<><strong>Preview data, not company disclosures.</strong> These figures were generated for exploration. Confirm the reporting year or adjust the figures before continuing.</>:<><strong>Verify against the original report.</strong> Check the source row, fiscal year column, and reporting units. Leave unmatched figures blank.</>}</p></div>
          {!active.preview&&Object.keys(prefillFigures(active.candidates??{},figures,active.year)).length>count&&<button type="button" className={button} onClick={()=>{amend({...active,figures:prefillFigures(active.candidates??{},figures,active.year)},"Extracted suggestions filled");setAttest(false)}}>Fill blank fields from extraction</button>}
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Reporting year"><input className={input} inputMode="numeric" value={active.year} onChange={e=>{amend({...active,year:e.target.value});setAttest(false)}}/></Field><Field label="Reporting period"><Select className={input} value={active.periodType??"annual"} onChange={value=>{amend({...active,periodType:value as Report["periodType"]});setAttest(false)}} options={[{value:"annual",label:"Annual"},{value:"half_year",label:"Half-year"},{value:"quarterly",label:"Quarterly"},{value:"interim",label:"Interim"},{value:"ttm",label:"Trailing 12 months (TTM)"}]}/></Field><Field label="Period start"><input type="date" className={input} value={active.periodStart??""} onChange={e=>{amend({...active,periodStart:e.target.value});setAttest(false)}}/></Field><Field label="Period end"><input type="date" className={input} value={active.periodEnd??""} onChange={e=>{amend({...active,periodEnd:e.target.value});setAttest(false)}}/></Field><Field label="Units shown in report"><Select className={input} value={active.scale??""} onChange={value=>{amend({...active,scale:value});setAttest(false)}} placeholder="Select units" options={[{value:"",label:"Select units"},...Object.keys(scales).map(value=>({value,label:value}))]}/></Field></div>{!periodValidation.valid&&<p className="text-xs text-muted">Reporting period required: {periodValidation.errors.join(" ")}</p>}
          <p className="text-sm text-muted">{company.currency} · {company.basis} · Approved values are normalized to millions.</p>
          {isReviewing&&<p role="status" className={`rounded-xl border px-3 py-2 text-sm ${check===undefined?"border-line bg-canvas":check.balanced?"border-[#b7deca] bg-[#e5f5ed] text-[#1b5c43]":"border-[#efd6a9] bg-[#fff5e4] text-[#68410d]"}`}><strong>Balance check:</strong> {check===undefined?"Add total assets, total liabilities, and equity to check the balance sheet.":check.balanced?"Assets match liabilities plus equity (within rounding tolerance).":`Assets differ from liabilities plus equity by ${fmt(check.difference)} in the entered units. Recheck these values before approval.`}</p>}
          {validation&&<div className="rounded-xl border border-line bg-white p-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-sm">Dataset validation</p><span className={statusBadge(validation.blockingCount===0?"good":"pending")}>{validation.blockingCount===0?"No blocking errors":`${validation.blockingCount} blocking errors`}</span></div><div className="mt-2 flex flex-wrap gap-3 text-xs text-muted"><span>{validation.warningCount} warnings</span><span>{validation.infoCount} information</span><span>Policy {validation.policyVersion}</span></div>{validation.findings.length?<ul className="mt-3 space-y-2">{validation.findings.map((finding,i)=><li key={finding.code+i} className="rounded-lg bg-canvas p-2.5 text-sm"><div className="flex flex-wrap items-center gap-2"><span className={badge}>{finding.severity}</span><strong>{finding.title}</strong></div><p className="mt-1 text-muted">{finding.message}</p></li>)}</ul>:<p className="mt-2 text-sm text-muted">No validation findings. Source-document review is still required.</p>}</div>}
          <Tabs items={Object.keys(reviewGroups)} value={group} change={setGroup} label="Financial figures to verify"/>
          <div className="divide-y divide-line">{reviewGroups[group].map(name=>{
            const entry=figures[name], choices=active.candidates?.[name]??[]
            return <div className={`grid items-start gap-3 rounded-lg px-2 py-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] ${isReviewing&&selectedMetric===name?"bg-canvas ring-1 ring-inset ring-[#ddd0f2]":""}`} key={name}>
              <div><Field label={name}><input type="number" step="any" placeholder="Not entered" value={entry?.value??""} className={input} onFocus={()=>showSource(name,entry)} onChange={e=>setFigure(name,e.target.value!==""&&Number.isFinite(+e.target.value)?{...entry,value:+e.target.value}:undefined)}/></Field>
              {entry&&!active.preview&&<><label className="mt-1 block text-sm text-muted">Source PDF page<input type="number" min="1" step="1" value={entry.page??""} placeholder="Optional" className={`${input} mt-1`} onChange={e=>{const n=Number(e.target.value);setFigure(name,{...entry,page:Number.isInteger(n)&&n>0?n:undefined})}}/></label>{entry.page&&<button className="min-h-11 text-left text-sm font-semibold text-brand hover:underline" onClick={()=>{showSource(name,entry);sourcePanel.current?.focus()}}>View page {entry.page}</button>}</>}</div>
              {choices.length>0&&<div><Field label={`PDF candidate for ${name}`}><Select className={input} value={String(choices.findIndex(c=>c.value===entry?.value&&c.page===entry?.page&&c.excerpt===entry?.excerpt))} onChange={value=>{const choice=choices[+value];if(choice){setFigure(name,choice);showSource(name,choice)}}} placeholder={entry?"Manually entered":"Choose a figure"} options={[{value:"-1",label:entry?"Manually entered":"Choose a figure"},...choices.map((c,i)=>({value:String(i),label:`${fmt(c.value)} · page ${c.page}`}))]}/></Field>{entry?.excerpt&&<p className="mt-1 text-sm break-words text-muted">{entry.excerpt}</p>}</div>}
            </div>
          })}</div>
          <div className="rounded-xl border border-line bg-canvas p-3"><p aria-live="polite" className="text-sm font-semibold">{count} figures entered</p>{conflict&&<p role="alert" className="mt-2 text-sm text-muted">An approved report already covers this year. Mark this report as a formal restatement and review the supersession warning to proceed.</p>}{conflictingApproved&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={!!active.restated} onChange={e=>{amend({...active,restated:e.target.checked},"Restatement status updated");setWarningAttest(false)}}/> This is a formal restatement replacing the currently approved FY {active.year} dataset.</label>}{!active.preview&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={attest} onChange={e=>setAttest(e.target.checked)}/> I checked the values, year, units, and reporting basis against the report.</label>}{!!validation?.warningCount&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={warningAttest} onChange={e=>setWarningAttest(e.target.checked)}/> I reviewed the validation warnings and confirm these figures are supported by the disclosure.</label>}<button className={`${primary} mt-2`} disabled={!yearValid(active.year)||!active.scale||!count||(!active.preview&&(!attest||!validation?.passed||!!validation.warningCount&&!warningAttest||conflict))} onClick={approve}>{nextReview?"Approve & review next":"Approve & unlock analysis"}</button></div>
          </div>
        </div>:reading&&batch.ids.indexOf(active.id)>=batch.completed?<div className="space-y-3"><p className="text-sm font-semibold">{batch.current!==active.id?"Waiting in queue":batch.preview?"Preparing preview figures…":batch.total?`Reading page ${batch.done} of ${batch.total}`:"Opening PDF…"}</p>{batch.current===active.id&&<progress aria-label="Current report progress" max={batch.total||1} value={batch.total?batch.done:undefined} className="w-full accent-brand"/>}</div>:<div className="space-y-3"><p className="text-sm text-muted">Prepare a populated preview, extract figures from the PDF, or enter them manually.</p><div className="flex flex-wrap gap-2">
          {selectedFiles.has(active.id)?<button disabled={reading} className={primary} onClick={()=>run([active],false)}>{active.stage===-1?"Retry extraction":"Extract figures"}</button>:<label className={`${primary} cursor-pointer focus-within:ring-2 focus-within:ring-brand`}>Reattach PDF<input disabled={reading} type="file" className="sr-only" accept=".pdf,application/pdf" aria-label="Reattach PDF" onChange={e=>{const file=e.target.files?.[0];if(file)auth.requireFiles([file],files=>{const selected=files[0];if(selected){selectedFiles.set(active.id,selected);amend({...active,name:selected.name,stage:0,issue:undefined},"PDF reattached")}});e.target.value=""}}/></label>}
          <button disabled={reading} className={button} onClick={()=>run([active],true)}>Prepare preview</button>
          <button disabled={reading} className={button} onClick={()=>{amend({...active,stage:4,issue:undefined},"Manual review opened");requestAnimationFrame(()=>review.current?.focus())}}>Enter figures manually</button>
        </div></div>}
        {active?.issue&&<p role="status" className="mt-3 rounded-lg border border-line bg-canvas p-3 text-sm text-muted">{active.issue}</p>}
        </div>
      </Section>
    </div>
    {deleteId&&<Dialog title="Remove report?" close={()=>setDelete("")}><p className="mb-4 text-sm text-muted">This removes the report and its figures from every project linked to the company.</p><button className={primary} onClick={async()=>{const file=selectedFiles.get(deleteId);if(file){try{await auth.cleanupFiles([file])}catch{return}}selectedFiles.delete(deleteId);const remaining=company.reports.filter(r=>r.id!==deleteId);update({...company,reports:remaining},"Report removed");select(remaining[0]?.id??"");setDelete("")}}>Remove report</button></Dialog>}
  </div>
}
export const elapsedLabel=(seconds:number)=>seconds<60?`${Math.round(seconds)}s`:`${Math.floor(seconds/60)}m ${Math.round(seconds%60)}s`
