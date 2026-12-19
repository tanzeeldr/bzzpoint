import { useEffect, useState } from "react"
import { useProgressiveAuth } from "./auth-context"
import { loadWorkspace, saveWorkspace } from "./supabase-workspace"
import type { FormEvent, ReactNode } from "react"
import { analysisYears, approved, capabilities, categories, demo, fmt, id, modules, pilotCompanies, reportingPeriod, thesisFields, workflows } from "./research-data"
import type { Citation, Company, Note, Project, Report, Research } from "./research-data"
import { badge, button, card, Dialog, Empty, Field, Heading, Icon, iconTile, input, primary, Section, Table, Tabs, td } from "./research-ui"
import { ExtraAnalysis, HistoryAnalysis, InvestmentIntelligence, Methodologies, projectValues, RatioAnalysis, SourceDialog, Statements } from "./research-analysis"
import { Documents, newReports, yearValid } from "./report-workspace"
import { Conclusions, PilotProgress } from "./pilot-workspace"
import { lookupOpenFigi, type OpenFigiMatch } from "./openfigi"
import { downloadProjectExport } from "./research-export"
import { restoreNoteRevision, saveNoteRevision } from "./note-revisions"
import { ValuationWorkspace } from "./valuation-workspace"
import { MarketDataWorkspace } from "./market-data-workspace"
import { WatchlistWorkspace } from "./watchlist-workspace"
import { ResearchPrintReport } from "./research-print"

const storageKey="bizpoint-research-preview-v1"
const emptyResearch:Research={projects:[],companies:[]}
const now=()=>new Date().toISOString()
const displayDate=(value:string)=>new Intl.DateTimeFormat("en",{month:"short",day:"numeric",year:"numeric"}).format(new Date(value))
const readResearch=()=>{try{return JSON.parse(localStorage.getItem(storageKey)??"null") as Research | null ?? emptyResearch}catch{return emptyResearch}}
const companyPath=(project:string,company:string,module="Overview")=>`project/${project}/company/${company}/${encodeURIComponent(module)}`
const getRoute=()=>location.hash.slice(1)||"home"
const nav = [
  ["WORKSPACE", [["home","Home","home"],["research","My Research","folder"]]],
  ["ASSET RESEARCH", [["companies","Companies","building"]]],
  ["RESEARCH TOOLS", [["analysis","Financial Analysis","statement"],["watchlist","Watchlist & Alerts","target"],["compare","Comparative Analysis","compare"],["notes","Research Notes","note"],["thesis","Investment Thesis","target"]]],
  ["RESOURCES", [["methodologies","Methodologies","book"],["settings","Settings","settings"]]],
] as const
const navLabels:Record<string,string>={home:"Research home",research:"My Research",companies:"Companies",analysis:"Financial Analysis",compare:"Comparative Analysis",notes:"Research Notes",thesis:"Investment Thesis",methodologies:"Methodologies",settings:"Settings",watchlist:"Watchlist & Alerts",profile:"Profile",create:"New research project",login:"Prototype sign-in"}
const reportInput="application/pdf,.pdf"
const recentRoute=(route:string)=>route.startsWith("project/")&&!route.includes("/add")&&!route.includes("/edit")

function Brand(){
  return <span className="inline-flex items-center gap-2.5">
    <svg aria-hidden="true" viewBox="0 0 36 36" width="36" height="36" className="shrink-0">
      <rect x=".5" y=".5" width="35" height="35" rx="9.5" fill="#302342" stroke="#624984"/>
      <path fill="#ded0ff" fillRule="evenodd" d="M11 8.5h7.4c3.55 0 5.8 1.86 5.8 4.72 0 1.78-.84 3.12-2.24 3.93 2 .72 3.04 2.26 3.04 4.43 0 3.29-2.48 5.42-6.32 5.42H11V8.5Zm3.5 3.1v4.25h3.72c1.58 0 2.46-.8 2.46-2.15 0-1.35-.88-2.1-2.46-2.1H14.5Zm0 7.22v5.08h4.05c1.82 0 2.9-.94 2.9-2.55 0-1.59-1.08-2.53-2.9-2.53H14.5Z"/>
      <circle cx="26.5" cy="9.5" r="1.5" fill="#ad8aff"/>
    </svg>
    <span className="text-[22px] leading-none font-semibold tracking-[-.052em] text-[#faf7ff]">BizPoint</span>
  </span>
}

function Blueprint(){
  return <svg aria-hidden="true" viewBox="0 0 390 216" className="pointer-events-none absolute right-0 bottom-0 hidden h-full w-[39%] md:block" preserveAspectRatio="xMaxYMid slice">
    <defs><pattern id="paperGrid" width="23" height="23" patternUnits="userSpaceOnUse"><path d="M23 0H0v23" fill="none" stroke="#695393" strokeOpacity=".45" strokeWidth="1"/></pattern><linearGradient id="paperFade"><stop stopColor="white" stopOpacity="0"/><stop offset=".55" stopColor="white"/></linearGradient><mask id="paperMask"><rect width="390" height="216" fill="url(#paperFade)"/></mask></defs>
    <g mask="url(#paperMask)"><rect width="390" height="216" fill="url(#paperGrid)"/><path d="M10 185H390" stroke="#8a6ab9"/><path d="M67 185v-33h27v33m13 0v-49h27v49m13 0v-69h27v69m13 0v-57h27v57m13 0v-80h27v80m13 0V90h27v95m13 0V75h27v110m13 0V45h27v140" fill="#6d49a4" stroke="#8a6ab9"/><path d="m40 165 59-29 57-16 45 4 45-32 50-14 65-37" fill="none" stroke="#c9aeff" strokeWidth="2" strokeLinejoin="round"/>{[[99,136],[156,120],[201,124],[246,92],[296,78],[361,41]].map(([x,y])=><circle key={x} cx={x} cy={y} r="4" fill="#3b245f" stroke="#c9aeff" strokeWidth="2"/>)}</g>
  </svg>
}

function FilePicker({onFiles,compact=false}:{onFiles:(files:File[])=>void;compact?:boolean}){
  const auth=useProgressiveAuth()
  const [drag,setDrag]=useState(false)
  const [error,setError]=useState("")
  const receive=(files:File[])=>{const pdf=files.filter(f=>f.type==="application/pdf"||f.name.toLowerCase().endsWith(".pdf"));setError(pdf.length<files.length?"Only PDF reports can be selected.":"");if(pdf.length)auth.requireFiles(pdf,onFiles)}
  return <div>
    <div onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);receive(Array.from(e.dataTransfer.files))}} className={`flex flex-wrap items-center gap-3 rounded-lg border border-dashed px-3 ${compact?"py-2":"py-5"} ${drag?"border-brand bg-tint":"border-[#baabce] bg-canvas"}`}>
      <span className={iconTile}><Icon name="upload" size={18}/></span><div className="min-w-36 flex-1"><p className="text-sm font-semibold">Drop annual reports here</p><p className="mt-0.5 text-sm text-muted">PDF only · multiple files supported</p></div>
      <label className={`${button} relative cursor-pointer focus-within:ring-2 focus-within:ring-brand`}>Browse files<input aria-label="Browse PDF annual reports" className="sr-only" type="file" accept={reportInput} multiple onChange={e=>{receive(Array.from(e.target.files??[]));e.target.value=""}}/></label>
    </div>{error&&<p role="alert" className="mt-2 text-sm text-muted">{error}</p>}
  </div>
}

function QuickStart({create}:{create:(name:string,description:string,company:string,reports:Report[])=>void}){
  const [name,setName]=useState(""),[description,setDescription]=useState(""),[company,setCompany]=useState(""),[reports,setReports]=useState<Report[]>([])
  return <form className="space-y-3.5" onSubmit={e=>{e.preventDefault();if(name.trim())create(name.trim(),description.trim(),company.trim(),reports)}}>
    <div className="grid gap-3 sm:grid-cols-2"><Field label="Research Project Name"><input className={input} required value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Pakistan Cement Industry"/></Field><Field label="Add Company (optional)"><input className={input} required={reports.length>0} value={company} onChange={e=>setCompany(e.target.value)} placeholder="Enter a company name"/></Field></div>
    <Field label="Description (optional)"><input className={input} value={description} onChange={e=>setDescription(e.target.value)} placeholder="What would you like to investigate?"/></Field>
    <div><p className="mb-1.5 text-sm font-semibold">Upload Annual Reports (optional)</p><FilePicker compact onFiles={files=>setReports(old=>[...old,...newReports(files)])}/></div>
    {!!reports.length&&<ul className="divide-y divide-line">{reports.map(r=><li key={r.id} className="flex items-center justify-between gap-2 text-sm"><span className="break-all">{r.name}</span><button type="button" className={button} onClick={()=>setReports(reports.filter(item=>item.id!==r.id))}>Remove</button></li>)}</ul>}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><button className={primary}>Create Research Project <Icon name="arrow" size={17}/></button><span className="text-sm text-muted">You can add companies later.</span></div>
  </form>
}

function ProjectForm({project,onSubmit,cancel}:{project?:Project;onSubmit:(data:Pick<Project,"name"|"description"|"category"|"tags">)=>void;cancel:()=>void}){
  const [data,setData]=useState({name:project?.name??"",description:project?.description??"",category:project?.category??categories[0],tags:project?.tags??""})
  return <form className="grid max-w-2xl gap-4" onSubmit={e=>{e.preventDefault();if(data.name.trim())onSubmit({...data,name:data.name.trim()})}}>
    <Field label="Project name"><input required className={input} value={data.name} onChange={e=>setData({...data,name:e.target.value})} placeholder="e.g. Pakistan Cement Industry Analysis"/></Field>
    <Field label="Description (optional)"><textarea className={input} rows={3} value={data.description} onChange={e=>setData({...data,description:e.target.value})}/></Field>
    <Field label="Research category"><select className={input} value={data.category} onChange={e=>setData({...data,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></Field>
    <Field label="Tags (optional)"><input className={input} value={data.tags} onChange={e=>setData({...data,tags:e.target.value})} placeholder="Cement, FY2025"/></Field>
    <div className="flex flex-wrap gap-2"><button className={primary}>{project?"Update project":"Create Research Project"}</button><button type="button" className={button} onClick={cancel}>Cancel</button></div>
  </form>
}

function CompanyForm({available,company,submit,attach}:{available:Company[];company?:Company;submit:(data:Company)=>void;attach:(id:string)=>void}){
  const [useExisting,setUseExisting]=useState(false),[existing,setExisting]=useState("")
  const [draft,setDraft]=useState<Company>(()=>company??{id:id(),name:"",symbol:"",sector:"",currency:"PKR",basis:"Consolidated",reports:[],exchange:""})
  const [error,setError]=useState("")
  const auth=useProgressiveAuth()
  const [exchangeCode,setExchangeCode]=useState(company?.exchange??"")
  const [lookupBusy,setLookupBusy]=useState(false)
  const [lookupError,setLookupError]=useState("")
  const [matches,setMatches]=useState<OpenFigiMatch[]>([])
  async function findSecurity(){
    if(!auth.session){setLookupError("Sign in to use the OpenFIGI security lookup.");return}
    if(!draft.symbol.trim()){setLookupError("Enter a ticker symbol first.");return}
    setLookupBusy(true);setLookupError("");setMatches([])
    try{const result=await lookupOpenFigi(auth.session,draft.symbol,exchangeCode);setMatches(result.matches);if(!result.matches.length)setLookupError("No matching security was returned. Check the ticker or exchange code.")}
    catch(reason){setLookupError(reason instanceof Error?reason.message:"OpenFIGI lookup failed.")}
    finally{setLookupBusy(false)}
  }
  function chooseMatch(match:OpenFigiMatch){
    setDraft(old=>({...old,name:match.name||old.name,symbol:match.ticker||old.symbol,exchange:match.exchangeCode||old.exchange,figi:match.figi||old.figi,compositeFigi:match.compositeFigi||old.compositeFigi,shareClassFigi:match.shareClassFigi||old.shareClassFigi}))
    setExchangeCode(match.exchangeCode);setMatches([]);setLookupError("")
  }
  function save(e:FormEvent){e.preventDefault();if(!draft.name.trim()||!draft.symbol.trim())return;if(draft.reports.some(r=>r.year&&!yearValid(r.year))){setError("Enter a valid four-digit reporting year, or leave it blank until review.");return}const normalized=draft.name.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g," ").trim();const possibleDuplicate=available.find(c=>c.id!==draft.id&&c.name.trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g," ").trim()===normalized);if(possibleDuplicate){setError("A company with this normalized name already exists. Link the existing company instead of creating a duplicate.");setUseExisting(true);setExisting(possibleDuplicate.id);return}submit({...draft,name:draft.name.trim(),symbol:draft.symbol.trim().toUpperCase()})}
  return <div className="space-y-4">
    {!company&&available.length>0&&<Tabs label="Company source" items={["New company","Existing company"]} value={useExisting?"Existing company":"New company"} change={item=>setUseExisting(item==="Existing company")}/>}
    {useExisting ? <form className="grid gap-4" onSubmit={e=>{e.preventDefault();if(existing)attach(existing)}}><Field label="Select a company"><select className={input} required value={existing} onChange={e=>setExisting(e.target.value)}><option value="">Select company</option>{available.map(c=><option key={c.id} value={c.id}>{c.name} ({c.symbol||"No symbol"})</option>)}</select></Field><p className="text-sm text-muted">This links the existing dataset without copying reports.</p><button className={`${primary} justify-self-start`}>Add company to project</button></form>:<form onSubmit={save} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><Field label="Company Name"><input className={input} required value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></Field><Field label="Stock Symbol"><input className={input} required value={draft.symbol} onChange={e=>setDraft({...draft,symbol:e.target.value.toUpperCase()})}/></Field><Field label="Exchange code (optional)"><input className={input} value={exchangeCode} onChange={e=>setExchangeCode(e.target.value.toUpperCase())} placeholder="e.g. US"/></Field><Field label="Sector (optional)"><input className={input} value={draft.sector} onChange={e=>setDraft({...draft,sector:e.target.value})}/></Field><Field label="Reporting Currency"><select className={input} value={draft.currency} onChange={e=>setDraft({...draft,currency:e.target.value})}><option>PKR</option><option>USD</option><option>EUR</option><option>GBP</option></select></Field><Field label="Financial Reporting Basis"><select className={input} value={draft.basis} onChange={e=>setDraft({...draft,basis:e.target.value})}><option>Consolidated</option><option>Standalone</option></select></Field></div>
      <div className="rounded-xl border border-line bg-canvas p-3"><div className="flex flex-wrap items-center gap-2"><button type="button" disabled={lookupBusy||!draft.symbol.trim()} className={button} onClick={()=>void findSecurity()}>{lookupBusy?"Searching OpenFIGI…":"Find security details with OpenFIGI"}</button><span className="text-xs text-muted">External identifier mapping · ticker required</span></div>{lookupError&&<p role="status" className="mt-2 text-sm text-muted">{lookupError}</p>}{matches.length>0&&<div className="mt-3 space-y-2"><p className="text-sm font-semibold">{matches.length} match(es) returned. Select the correct listing:</p>{matches.map((match,i)=><button type="button" key={match.figi||match.shareClassFigi||i} className="flex w-full flex-col rounded-lg border border-line bg-white p-3 text-left hover:bg-tint" onClick={()=>chooseMatch(match)}><span className="font-semibold">{match.name||"Unnamed security"} · {match.ticker}</span><span className="text-xs text-muted">{[match.exchangeCode,match.securityType,match.marketSector,match.figi].filter(Boolean).join(" · ")}</span></button>)}</div>}</div>
      <div><h3 className="mb-2 text-base font-bold">Annual reports</h3><FilePicker onFiles={files=>setDraft({...draft,reports:[...draft.reports,...newReports(files)]})}/><p className="mt-2 text-sm text-muted">Add one or more reports now, or later. Review the PDF figures in Documents before approving them for analysis.</p></div>
      {!!draft.reports.length&&<div className="divide-y divide-line">{draft.reports.map(r=><div key={r.id} className="flex flex-wrap items-center gap-2 py-2 text-sm"><span className="min-w-32 flex-1 break-all">{r.name}</span><input aria-label={`Reporting year for ${r.name}`} value={r.year} placeholder="FY year" className={`${input} w-24`} onChange={e=>setDraft({...draft,reports:draft.reports.map(d=>d.id===r.id?{...d,year:e.target.value}:d)})}/><button className={button} type="button" onClick={()=>setDraft({...draft,reports:draft.reports.filter(d=>d.id!==r.id)})}>Remove</button></div>)}</div>}
      {error&&<p role="alert" className="text-sm text-muted">{error}</p>}
      <button className={primary}>{company?"Update company":"Add Company"}</button>
    </form>}
  </div>
}

function Notes({project,companies,company,onChange}:{project:Project;companies:Company[];company?:Company;onChange:(notes:Note[],label?:string)=>void}){
  const [selected,setSelected]=useState(""),[query,setQuery]=useState(""),[revisionMessage,setRevisionMessage]=useState("")
  const note=project.notes.find(n=>n.id===selected)
  const list=project.notes.filter(n=>(!company||n.company===company.id)&&(n.title+" "+n.text+" "+n.tags).toLowerCase().includes(query.toLowerCase()))
  const related=companies.find(c=>c.id===note?.company)
  function edit(patch:Partial<Note>){setRevisionMessage("");onChange(project.notes.map(n=>n.id===selected?{...n,...patch}:n))}
  function saveRevision(){
    if(!note)return
    const next=saveNoteRevision(note,new Date().toISOString(),id())
    if(next===note){setRevisionMessage("No new changes to save.");return}
    onChange(project.notes.map(n=>n.id===selected?next:n),"Note revision saved")
    setRevisionMessage("Revision saved.")
  }
  function restoreRevision(revision:NonNullable<Note["revisions"]>[number]){
    if(!note)return
    const next=restoreNoteRevision(note,revision,new Date().toISOString(),id())
    onChange(project.notes.map(n=>n.id===selected?next:n),"Note revision restored")
    setRevisionMessage("Previous content restored as a new version.")
  }
  return <Section title="Research Notes" description="Private to this research project in the workspace. Save named revisions before major edits." action={<button className={primary} onClick={()=>{const fresh:Note={id:id(),title:"Untitled note",text:"",tags:"",company:company?.id??"",metric:"",document:""};onChange([...project.notes,fresh],"Note created");setSelected(fresh.id);setQuery("");setRevisionMessage("")}}><Icon name="plus" size={17}/> New note</button>}>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"><aside className="rounded-xl border border-line bg-canvas p-3"><Field label="Search notes"><input className={input} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title, text, tags"/></Field><p className="mt-3 text-sm text-muted">{list.length?list.length+" "+(list.length===1?"note":"notes"):query?"No matching notes.":"No notes yet."}</p><ul className="mt-2 space-y-1">{list.map(n=><li key={n.id}><button aria-pressed={selected===n.id} className={selected===n.id?"flex min-h-11 w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm border-[#bca7e0] bg-tint":"flex min-h-11 w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm border-line bg-white hover:bg-tint"} onClick={()=>{setSelected(n.id);setRevisionMessage("")}}><Icon name="note" size={16}/><span className="min-w-0"><span className="block break-words font-semibold">{n.title||"Untitled note"}</span>{n.tags&&<span className="break-words text-muted">{n.tags}</span>}</span></button></li>)}</ul></aside>
      {note?<div className="grid gap-3"><Field label="Title"><input className={input} value={note.title} onChange={e=>edit({title:e.target.value})}/></Field><Field label="Research note"><textarea className={input} rows={6} value={note.text} onChange={e=>edit({text:e.target.value})} placeholder="Record your findings and evidence…"/></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Company"><select className={input} value={note.company} onChange={e=>edit({company:e.target.value,document:""})}><option value="">Project-wide</option>{companies.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field><Field label="Financial metric"><input className={input} value={note.metric} onChange={e=>edit({metric:e.target.value})} placeholder="e.g. Gross Profit Margin"/></Field><Field label="Document"><select className={input} value={note.document} onChange={e=>edit({document:e.target.value})}><option value="">No document</option>{related?.reports.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></Field><Field label="Tags"><input className={input} value={note.tags} onChange={e=>edit({tags:e.target.value})} placeholder="Quality, FY2025"/></Field></div>
        <section aria-label="Note revision history" className="rounded-xl border border-line bg-canvas p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Revision history</h3><p className="text-xs text-muted">{note.revisions?.length??0} saved revisions · manual snapshots</p></div><button className={button} onClick={saveRevision}>Save revision</button></div>{revisionMessage&&<p role="status" className="mt-2 text-sm text-muted">{revisionMessage}</p>}{note.revisions?.length?<ol className="mt-3 space-y-2">{[...note.revisions].reverse().map(revision=><li key={revision.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 py-2"><div className="min-w-0"><p className="text-sm font-medium">{revision.title||"Untitled note"}</p><p className="text-xs text-muted">{new Date(revision.createdAt).toLocaleString()}</p><p className="mt-1 line-clamp-2 break-words text-xs text-muted">{revision.text||"Empty note content"}</p></div><button className={button} onClick={()=>restoreRevision(revision)}>Restore</button></li>)}</ol>:<p className="mt-3 text-sm text-muted">No saved revisions yet. Save a snapshot before a significant edit.</p>}</section>
      </div>:<Empty icon="note" title="Select or create a note" description="Capture findings, link supporting evidence, and keep project context together."/>}
    </div>
  </Section>
}
function Thesis({project,onChange}:{project:Project;onChange:(thesis:Project["thesis"])=>void}){
  const [active,setActive]=useState(thesisFields[0])
  const drafted=thesisFields.filter(f=>project.thesis[f]?.trim()).length
  return <Section title="Investment Thesis" description="Build an independent assessment in two layers: explain the investment case, then record the evidence supporting each key conclusion. BizPoint does not provide buy or sell recommendations.">
    <div className="mb-3 grid gap-2 sm:grid-cols-2"><div className="rounded-lg bg-canvas p-3"><p className="text-xs font-semibold text-muted">1 · Thesis narrative</p><p className="mt-1 text-sm">Explain the business, drivers, risks and valuation view.</p></div><div className="rounded-lg bg-canvas p-3"><p className="text-xs font-semibold text-muted">2 · Evidence-backed conclusions</p><p className="mt-1 text-sm">Attach approved report figures and source-page references below.</p></div></div>\n    <div className="grid gap-5 md:grid-cols-[minmax(200px,1fr)_minmax(0,2.5fr)]"><div className="rounded-xl border border-line bg-canvas p-3"><p className="text-sm font-semibold">Draft progress</p><progress className="my-2 block w-full accent-brand" aria-label="Thesis sections drafted" max={thesisFields.length} value={drafted}/><p className="mb-3 text-sm text-muted">{drafted} of {thesisFields.length} sections drafted</p><div className="md:hidden"><Field label="Thesis section"><select className={input} value={active} onChange={e=>setActive(e.target.value)}>{thesisFields.map(f=><option key={f}>{f}</option>)}</select></Field></div><nav aria-label="Thesis sections" className="hidden space-y-1 md:block">{thesisFields.map(f=><button key={f} aria-current={active===f?"step":undefined} className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-sm font-semibold ${active===f?"bg-tint text-brand-deep":"text-muted hover:bg-white"}`} onClick={()=>setActive(f)}>{f}{project.thesis[f]?.trim()?<span aria-label="Drafted"><Icon name="check" size={16}/></span>:<Icon name="next" size={15}/>}</button>)}</nav></div><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">Thesis narrative</p><span className={badge}>{project.thesis[active]?.trim()?"Drafted":"Not drafted"}</span></div><Field label={active}><textarea className={`${input} leading-relaxed`} rows={11} value={project.thesis[active]??""} placeholder="Write the reasoning behind your assessment. Keep factual claims traceable to the evidence section below." onChange={e=>onChange({...project.thesis,[active]:e.target.value})}/></Field></div></div>
  </Section>
}

function ProjectList({items,companies,open,create}:{items:Project[];companies:Company[];open:(route:string)=>void;create:()=>void}){
  const [query,setQuery]=useState("")
  const filtered=items.filter(p=>p.name.toLowerCase().includes(query.trim().toLowerCase())||p.tags.toLowerCase().includes(query.trim().toLowerCase()))
  return !items.length ? <Empty title="No research projects yet." description="Create your first research project to start analyzing companies." action={<button className={primary} onClick={create}><Icon name="plus" size={17}/> Create Research Project</button>}/>:
    <div className="space-y-3"><Field label="Search research projects"><input className={input} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by project name or tag"/></Field>{filtered.length?<Table head={["Project","Companies","Reporting period","Research progress","Last activity","Action"]}>{filtered.map(p=>{const linked=companies.filter(c=>p.companies.includes(c.id)),reports=linked.flatMap(c=>c.reports);return <tr key={p.id}><th scope="row" className={`${td} min-w-44 font-semibold`}>{p.name}{p.demo&&<span className={`${badge} mt-1 block`}>Illustrative</span>}</th><td className={`${td} text-right`}>{linked.length}</td><td className={`${td} text-right whitespace-nowrap`}>{reportingPeriod(linked)}</td><td className={`${td} text-right whitespace-nowrap`}>{reports.length?`${reports.filter(r=>r.stage>=5).length}/${reports.length} reviewed`:"Not started"}</td><td className={`${td} text-right whitespace-nowrap text-muted`}>{displayDate(p.updated)}</td><td className="px-3 text-right"><button className="min-h-11 font-semibold whitespace-nowrap text-brand hover:underline" onClick={()=>open(`project/${p.id}`)}>Open project</button></td></tr>})}</Table>:<Empty title="No matching projects" description="Try another project name or tag."/>}</div>
}

function CompanyList({companies,open}:{companies:Company[];open:(company:Company)=>void}){
  const [query,setQuery]=useState("")
  const [sector,setSector]=useState("All sectors")
  const sectors=Array.from(new Set(companies.map(c=>c.sector).filter(Boolean))).sort()
  const filtered=companies.filter(c=>(sector==="All sectors"||c.sector===sector)&&[c.name,c.symbol,c.sector].some(value=>value.toLowerCase().includes(query.trim().toLowerCase())))
  return !companies.length?<Empty icon="building" title="No companies added" description="Add a PSX-listed company or link one from another project to begin organizing reports."/>:
    <div className="space-y-3"><div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]"><Field label="Search companies"><input className={input} type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Company name, ticker or sector"/></Field><Field label="Sector"><select className={input} value={sector} onChange={e=>setSector(e.target.value)}><option>All sectors</option>{sectors.map(value=><option key={value}>{value}</option>)}</select></Field></div><p className="text-xs text-muted">{filtered.length} of {companies.length} companies</p>{filtered.length?<Table head={["Company","Reporting period","Reports","Verification","Analysis"]}>{filtered.map(c=><tr key={c.id}><th scope="row" className={`${td} min-w-36 font-semibold`}>{c.name}<span className="mt-1 block text-sm font-normal text-muted">{c.symbol||"Symbol not set"}{c.sector&&` · ${c.sector}`}</span></th><td className={`${td} text-right whitespace-nowrap`}>{reportingPeriod([c])}</td><td className={`${td} text-right`}>{c.reports.length}</td><td className={`${td} text-right whitespace-nowrap`}><span className={badge}>{c.example!==undefined?"Illustrative":!c.reports.length?"No reports":`${c.reports.filter(approved).length} of ${c.reports.length} approved`}</span></td><td className="px-3 text-right"><button className="min-h-11 font-semibold whitespace-nowrap text-brand hover:underline" onClick={()=>open(c)}>Open analysis</button></td></tr>)}</Table>:<Empty title="No matching companies" description="Try another company name, ticker or sector."/>}</div>
}

function Home({research,open,launch}:{research:Research;open:(route:string)=>void;launch:()=>void}){
  const hasResearch=research.projects.length>0
  const companies=research.companies.length
  const reports=research.companies.flatMap(c=>c.reports)
  const approvedReports=reports.filter(approved).length
  const pendingReports=reports.filter(r=>r.stage>=0&&r.stage<6).length
  const recent=[...research.projects].sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,5)
  if(!hasResearch) return <div className="space-y-5">
    <section className="relative isolate overflow-hidden rounded-2xl border border-[#493165] bg-[linear-gradient(105deg,#211438_8%,#302055_59%,#4c2989_100%)] px-5 py-8 text-white shadow-[0_7px_20px_#26133e1f] sm:px-8 sm:py-10 xl:px-10">
      <Blueprint/><div className="relative max-w-[710px]">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#8972ad] bg-[#342351] px-3 py-1.5 text-xs font-semibold tracking-wider text-[#f0e5ff]"><span className="size-2 rounded-full bg-[#c4aaff]"/> PSX INVESTMENT RESEARCH</p>
        <h1 className="max-w-[620px] text-[clamp(2rem,4.2vw,3.6rem)] leading-[1.04] font-bold tracking-[-.058em]">Build your research from the evidence up.</h1>
        <p className="mt-4 max-w-[510px] text-sm leading-relaxed text-[#eee3ff] sm:text-base">Organise listed companies, verify financial disclosures, analyse performance and document your investment thesis in one workspace.</p>
        <div className="mt-6 flex flex-wrap gap-2"><button className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-[#e7daff] px-4 text-sm font-bold text-[#302055] hover:bg-white" onClick={()=>open("create")}><Icon name="plus" size={18}/> Create your first research project</button><button className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#9f86c7] bg-[#302055] px-4 text-sm font-semibold text-white hover:bg-[#4c3671]" onClick={launch}><Icon name="book" size={17}/> Explore sample research</button></div>
      </div>
    </section>
    <div className="grid gap-4 lg:grid-cols-3">
      <article className={card+" p-4"}><h2 className="text-sm font-bold">01 · Define your research</h2><p className="mt-1 text-sm text-muted">Create a project around a company, sector or investment question.</p></article>
      <article className={card+" p-4"}><h2 className="text-sm font-bold">02 · Verify disclosures</h2><p className="mt-1 text-sm text-muted">Upload annual reports and review extracted figures against their original sources.</p></article>
      <article className={card+" p-4"}><h2 className="text-sm font-bold">03 · Build your thesis</h2><p className="mt-1 text-sm text-muted">Analyse statements, ratios, trends and valuation assumptions before documenting conclusions.</p></article>
    </div>
    <Section title="Your workspace is ready" description="Start with a research project. You can add PSX-listed companies and reports as your work develops."><div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-xl text-sm text-muted">Your research library will appear here once you create your first project.</p><button className={primary} onClick={()=>open("create")}><Icon name="plus" size={17}/> Create Research Project</button></div></Section>
  </div>
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className={badge}>PSX RESEARCH WORKSPACE</p><h1 className="mt-2 text-3xl font-bold tracking-tight">Research overview</h1><p className="mt-1 text-sm text-muted">A snapshot of your research projects and verification progress.</p></div><button className={primary} onClick={()=>open("create")}><Icon name="plus" size={17}/> New research project</button></div>
    <Summary items={[[ "Active projects",String(research.projects.length) ],[ "Companies covered",String(companies) ],[ "Reports approved",String(approvedReports) ],[ "Awaiting review",String(pendingReports) ]]}/>
    <div className="grid gap-3 lg:grid-cols-[1.2fr_.8fr]"><Section title="Research needing attention" description="Prioritize verification before relying on financial outputs."><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-2xl font-bold tabular-nums">{pendingReports}</p><p className="text-sm text-muted">Reports awaiting review</p></div><button className={pendingReports?primary:button} onClick={()=>open(research.projects.find(p=>p.companies.some(id=>research.companies.find(c=>c.id===id)?.reports.some(r=>r.stage===4)))? `project/${research.projects.find(p=>p.companies.some(id=>research.companies.find(c=>c.id===id)?.reports.some(r=>r.stage===4)))!.id}`: "research")}>{pendingReports?"Review pending reports":"Open research library"} <Icon name="arrow" size={16}/></button></div></Section><Section title="Research coverage" description="Your current research footprint."><p className="text-sm font-semibold">{research.projects.length} projects · {companies} companies</p><p className="mt-1 text-sm text-muted">{approvedReports} approved reports available for analysis.</p></Section></div>
    {research.resume&&<Section title="Continue where you left off" action={<button className={button} onClick={()=>open(research.resume!)}>Resume research <Icon name="arrow" size={16}/></button>}><p className="text-sm text-muted">{research.projects.find(p=>p.id===research.resume?.split("/")[1])?.name??"Return to your recent research activity."}</p></Section>}
    <Section title="Recent research projects" description="Your most recently updated research work." action={<button className={button} onClick={()=>open("research")}>View all projects <Icon name="arrow" size={16}/></button>}>
      <ProjectList items={recent} companies={research.companies} open={open} create={()=>open("create")}/>
    </Section>
    <Section title="Research workflow" description="A consistent process from company disclosures to an evidence-backed investment thesis."><ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{workflows.map(([label,sub],i)=><li key={label} className="rounded-xl border border-line bg-canvas p-3"><p className="text-xs font-bold tracking-wider text-brand">STEP 0{i+1}</p><h3 className="mt-2 text-sm font-bold">{label}</h3><p className="mt-1 text-sm text-muted">{sub}</p></li>)}</ol></Section>
  </div>
}
function ComingSoon({title,description,focus}:{title:string;description:string;focus:string[]}) {
  return <div className="space-y-5">
    <section className="relative overflow-hidden rounded-2xl border border-[#4b3a60] bg-[linear-gradient(120deg,#261a35,#38264f)] p-6 text-white sm:p-8">
      <div className="relative z-10 max-w-2xl">
        <span className="inline-flex rounded-full border border-[#9d86bd]/50 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#e2d5f5]">COMING SOON</span>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">{title} Research</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-[#e2d9ec]">{description}</p>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[.14em] text-[#c8b7df]">Planned research capabilities</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">{focus.map(item=><li key={item} className="flex items-start gap-2 text-sm text-[#f4effa]"><Icon name="check" size={16}/>{item}</li>)}</ul>
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -bottom-28 size-80 rounded-full border border-white/10"/><div aria-hidden="true" className="pointer-events-none absolute -right-5 -bottom-16 size-56 rounded-full border border-white/10"/>
    </section>
    <section className={card+" p-5 sm:p-6"}>
      <p className="text-sm font-semibold">This research module is not active yet.</p>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">BizPoint is currently focused on completing its Companies research experience. This module will be developed independently, with its own data model, validation rules, research methodology and analytical tools.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2"><span className={badge}>Planned module</span><span className="text-xs text-muted">No investment data or analysis is available here yet.</span></div>
    </section>
  </div>
}

export default function App(){
  const auth=useProgressiveAuth()
  const [research,setResearch]=useState<Research>(readResearch)
  const [cloudReady,setCloudReady]=useState(false)
  const [route,setRoute]=useState(getRoute)
  const [save,setSave]=useState("Saved on this device")
  const [retry,setRetry]=useState(0)
  const [mobile,setMobile]=useState(false)
  const [source,setSource]=useState<Parameters<typeof SourceDialog>[0]["point"]|null>(null)
  const [showHistory,setShowHistory]=useState(false)
  const [reset,setReset]=useState(false)
  const parts=route.split("/")
  const project=parts[0]==="project"?research.projects.find(p=>p.id===parts[1]):undefined
  const linked=project?.companies.map(key=>research.companies.find(c=>c.id===key)).filter((c):c is Company=>!!c)??[]
  const company=parts[2]==="company"?linked.find(c=>c.id===parts[3]):undefined
  const module=company?decodeURIComponent(parts[4]??"Overview"):""
  const projectView=parts[2]??"overview"
  const values=projectValues(research.overrides??{})
  const metadata=auth.session?.user.user_metadata??{}
  const accountName=typeof metadata.full_name==="string"?metadata.full_name:""
  const accountCountry=typeof metadata.country_code==="string"?metadata.country_code:""
  const profile=research.profile??{name:accountName||"Researcher",email:auth.session?.user.email??"",countryCode:accountCountry,notifications:false}

  useEffect(()=>{const sync=()=>{setRoute(getRoute());setMobile(false);window.scrollTo(0,0)};window.addEventListener("hashchange",sync);return()=>window.removeEventListener("hashchange",sync)},[])
  useEffect(()=>{
    let active=true
    setCloudReady(false)
    if(auth.loading)return
    if(!auth.session){setCloudReady(true);auth.workspaceLoaded();return}
    loadWorkspace(auth.session).then(async cloud=>{
      if(!active)return
      if(cloud){const savedProfile=cloud.profile;const accountProfile={name:savedProfile?.name||accountName||"Researcher",email:auth.session?.user.email??savedProfile?.email??"",countryCode:accountCountry||savedProfile?.countryCode,notifications:savedProfile?.notifications??false};setResearch({...cloud,profile:accountProfile});if(!savedProfile||savedProfile.name!==accountProfile.name||savedProfile.email!==accountProfile.email||savedProfile.countryCode!==accountProfile.countryCode)await saveWorkspace(auth.session!,{...cloud,profile:accountProfile});localStorage.removeItem(storageKey)}
      else {
        const local=readResearch()
        if(local.projects.length||local.companies.length){setResearch(local);await saveWorkspace(auth.session!,local);localStorage.removeItem(storageKey)}
        else setResearch({...emptyResearch,profile:{name:accountName||"Researcher",email:auth.session?.user.email??"",countryCode:accountCountry,notifications:false}})
      }
      if(active){setCloudReady(true);auth.workspaceLoaded()}
    }).catch(error=>{
      if(!active)return
      setSave(error instanceof Error?error.message:"Unable to load cloud workspace.")
    })
    return()=>{active=false}
  },[auth.loading,auth.session?.access_token])
  useEffect(()=>{
    if(!cloudReady)return
    let timer:number|undefined
    if(auth.session){
      setSave("Saving to cloud…")
      timer=window.setTimeout(()=>{saveWorkspace(auth.session!,research).then(()=>setSave("Saved to your account")).catch(error=>setSave(error instanceof Error?error.message:"Cloud save failed."))},500)
    }else{
      let success=true
      try{localStorage.setItem(storageKey,JSON.stringify(research))}catch{success=false}
      timer=window.setTimeout(()=>{if(success)setSave("Saved on this device");else {setSave("Unable to save. Retrying.");setRetry(n=>n+1)}},350)
    }
    return()=>{if(timer)clearTimeout(timer)}
  },[research,retry,auth.session?.access_token,cloudReady])
  function mutate(updater:(state:Research)=>Research){setSave(auth.session?"Saving to cloud…":"Saving on this device…");setResearch(updater)}
  function open(next:string){
    if(recentRoute(next)&&research.resume!==next)mutate(state=>({...state,resume:next}))
    setMobile(false)
    if(getRoute()===next){window.scrollTo(0,0);return}
    location.hash=next
  }
  function updateProject(key:string,patch:Partial<Project>,label?:string){
    mutate(state=>({...state,projects:state.projects.map(p=>p.id===key?{...p,...patch,updated:now(),history:label?[{label,date:now()},...p.history].slice(0,30):p.history}:p)}))
  }
  function createProject(data:Pick<Project,"name"|"description"|"category"|"tags">, companyName="",reports:Report[]=[]){
    const c:Company|undefined=companyName?{id:id(),name:companyName,symbol:"",sector:"",basis:"Consolidated",currency:"PKR",reports}:undefined
    const next:Project={...data,id:id(),companies:c?[c.id]:[],notes:[],thesis:{},updated:now(),history:[{label:"Project created",date:now()}]}
    const target=c&&reports.length?companyPath(next.id,c.id,"Documents"):`project/${next.id}`
    mutate(state=>({...state,resume:target,projects:[next,...state.projects],companies:c?[...state.companies,c]:state.companies}))
    open(target)
  }
  function updateCompany(next:Company,label?:string){
    if(!project)return
    mutate(state=>({...state,companies:state.companies.map(c=>c.id===next.id?next:c),projects:state.projects.map(p=>p.id===project.id?{...p,updated:now(),history:label?[{label,date:now()},...p.history].slice(0,30):p.history}:p)}))
  }
  function addCompany(next:Company){
    if(!project)return
    const duplicate=research.companies.find(c=>c.symbol&&c.symbol===next.symbol)
    const chosen=duplicate??next
    if(project.companies.includes(chosen.id)){open(companyPath(project.id,chosen.id,"Documents"));return}
    const merged=duplicate&&next.reports.length?{...duplicate,reports:[...duplicate.reports,...next.reports]}:chosen
    mutate(state=>({...state,companies:duplicate?state.companies.map(c=>c.id===duplicate.id?merged:c):[...state.companies,chosen],projects:state.projects.map(p=>p.id===project.id?{...p,companies:[...p.companies,chosen.id],updated:now(),history:[{label:`${chosen.name} linked`,date:now()},...p.history].slice(0,30)}:p)}))
    open(companyPath(project.id,chosen.id,"Documents"))
  }
  function launch(){
    const sample=demo()
    if(!research.projects.some(p=>p.id===sample.project.id))mutate(state=>({...state,projects:[...state.projects,sample.project],companies:[...state.companies,...sample.companies]}))
    open(`project/${sample.project.id}`)
  }
  function launchPilot(){
    const key="psx-cement-pilot"
    if(!research.projects.some(p=>p.id===key))mutate(state=>{
      if(state.projects.some(p=>p.id===key))return state
      const companies=pilotCompanies.map(([symbol,name])=>state.companies.find(c=>c.symbol===symbol&&c.currency==="PKR"&&c.basis==="Consolidated"&&c.example===undefined)??{id:id(),name,symbol,sector:"Cement",currency:"PKR",basis:"Consolidated",reports:[]})
      const pilot:Project={id:key,name:"PSX Cement Research Pilot",description:"Verify five years of disclosures for three cement companies, compare them on a common reporting basis, and develop one cited investment thesis.",category:categories[0],tags:"Cement, PSX",companies:companies.map(c=>c.id),notes:[],thesis:{},conclusions:[],updated:now(),history:[{label:"Cement pilot opened",date:now()}],pilot:true}
      return {...state,projects:[pilot,...state.projects],companies:[...state.companies,...companies.filter(c=>!state.companies.some(existing=>existing.id===c.id))]}
    })
    open(`project/${key}`)
  }
  function openCitation(citation:Citation){
    if(!project)return
    setSource(null)
    open(`${companyPath(project.id,citation.companyId,"Documents")}/${citation.reportId}/${citation.page}`)
  }
  const roomy="space-y-5"
  const newButton=<button className={primary} onClick={()=>open("create")}><Icon name="plus" size={17}/> Start New Research</button>
  const activeGlobal=project?(company?"analysis":projectView==="compare"||projectView==="notes"||projectView==="thesis"?projectView:"research"):route
  const sidebar=<><button className="mb-6 flex min-h-11 w-full items-center rounded-lg px-2 text-left hover:bg-[#30243e]" onClick={()=>open("home")} aria-label="BizPoint home"><Brand/></button>
    <nav aria-label="Application navigation" className="flex flex-1 flex-col gap-6">{nav.map(([group,items])=><div key={group}><p className="mb-1.5 px-2.5 text-xs font-semibold tracking-[.13em] text-[#bdb1ce]">{group}</p>{items.map(([path,label,icon])=><button key={path} aria-current={activeGlobal===path?"page":undefined} className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium ${activeGlobal===path?"bg-[#382753] text-white":"text-[#d2c8df] hover:bg-[#2b2338]"}`} onClick={()=>open(project&&["compare","notes","thesis"].includes(path)?`project/${project.id}/${path}`:project&&path==="analysis"&&linked[0]?companyPath(project.id,company?.id??linked[0].id,"Financial Statements"):path)}><Icon name={icon} size={17}/><span className="flex-1">{label}</span>{activeGlobal===path&&<span className="size-1.5 rounded-full bg-[#b695ff]"/>}</button>)}</div>)}</nav>
    <div className="mt-5 border-t border-[#4a3c59] pt-3"><button onClick={()=>open("profile")} aria-current={route==="profile"?"page":undefined} className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium text-[#d2c8df] hover:bg-[#332642] aria-[current=page]:bg-[#382753]"><Icon name="user" size={17}/> Profile</button></div></>
  let content:ReactNode
  if(route==="home")content=<Home research={research} open={open} launch={launch}/>
  else if(route==="create"||project&&projectView==="edit")content=<div className={roomy}><Heading eyebrow="My Research" title={project?"Edit research project":"Create Research Project"} description="Define the scope of your research. You can organize companies and annual reports after creation."/><Section title="Project details"><ProjectForm key={project?.id??"new"} project={project} onSubmit={data=>{if(project){updateProject(project.id,data,"Project details updated");open(`project/${project.id}`)}else createProject(data)}} cancel={()=>open(project?`project/${project.id}`:"home")}/></Section></div>
  else if(route==="research")content=<div className={roomy}><Heading title="My Research" description="Manage your research projects, track progress, and return to your work." actions={newButton}/><Section title="Research projects" action={<button className={button} onClick={launch}>Open illustrative project</button>}><ProjectList items={research.projects} companies={research.companies} open={open} create={()=>open("create")}/></Section></div>
  else if(route==="watchlist")content=<div className={roomy}><Heading title="Watchlist & Alerts" description="Track PSX companies and evaluate threshold rules against your latest research data."/><WatchlistWorkspace research={research} onChange={next=>mutate(()=>next)}/></div>
  else if(route==="companies"||route==="analysis")content=<div className={roomy}><Heading title={navLabels[route]} description="Access companies already linked to your research. Financial datasets can be shared across projects." actions={newButton}/><Section title="Company library"><CompanyList companies={research.companies} open={c=>{const p=research.projects.find(p=>p.companies.includes(c.id));if(p)open(companyPath(p.id,c.id,route==="analysis"?"Financial Statements":"Overview"))}}/></Section></div>
    else if(route==="methodologies")content=<div className={roomy}><Heading title="Methodologies" description="Understand what each metric measures, how it is calculated, and when it can be misleading."/><Methodologies/></div>
  else if(route==="settings"||route==="profile")content=<div className={roomy}><Heading title={navLabels[route]} description="Manage your account identity, preferences, and research workspace."/><div className="grid gap-4 xl:grid-cols-2"><Section title="Profile information"><div className="grid gap-3"><Field label="Display name"><input className={input} value={profile.name} onChange={e=>mutate(state=>({...state,profile:{...profile,name:e.target.value}}))}/></Field><Field label="Email"><input className={input} type="email" value={profile.email} onChange={e=>mutate(state=>({...state,profile:{...profile,email:e.target.value}}))} placeholder="Researcher email (optional)" readOnly={!!auth.session}/></Field>{auth.session&&<Field label="Country"><input className={input} value={profile.countryCode??""} readOnly/></Field>}</div></Section><Section title="Account and security" description={auth.session?"Your account is secured by Supabase authentication.":"Sign in when you first upload a report to create a private cloud workspace."}><button className={button} onClick={async()=>{if(auth.session){await auth.logout();setResearch(emptyResearch);localStorage.removeItem(storageKey);setCloudReady(true);open("home")}else open("home")}}>{auth.session?"Sign out":"Account required on first PDF upload"}</button></Section><Section title="Preferences and notifications" description="Display currency is set per company. BizPoint currently uses a light interface."><label className="flex min-h-11 items-center gap-2 text-sm"><input className="size-5 accent-brand" type="checkbox" checked={profile.notifications} onChange={e=>mutate(state=>({...state,profile:{...profile,notifications:e.target.checked}}))}/> Show verification reminder preference</label><p className="text-sm text-muted">Notification delivery is not currently enabled.</p></Section><Section title="Data management" description={auth.session?"Your research workspace is saved to your private cloud account. Temporary PDF files are removed after processing.":"Research is stored on this device only until you create an account."}><button className={button} onClick={()=>setReset(true)}>Clear local workspace data</button></Section></div></div>
  else if(project){
    const projectBase=`project/${project.id}`
    const reports=linked.flatMap(c=>c.reports)
    const projectTabLabels:{[key:string]:string}={overview:"Project Overview",compare:"Comparative Analysis",notes:"Research Notes",thesis:"Investment Thesis",report:"Print Report"}
    const openCompany=(c:Company)=>open(companyPath(project.id,c.id))
    const addButton=<button className={primary} onClick={()=>open(`${projectBase}/add`)}><Icon name="plus" size={17}/> Add Company</button>
    let body:ReactNode
    if(projectView==="report")body=<ResearchPrintReport project={project} companies={linked}/>
    else if(projectView==="add")body=<Section title="Company information" description="Add a new dataset or link a company already in your library."><CompanyForm available={research.companies.filter(c=>!project.companies.includes(c.id))} submit={addCompany} attach={key=>{updateProject(project.id,{companies:[...project.companies,key]},"Existing company linked");open(companyPath(project.id,key,"Documents"))}}/></Section>
    else if(company){
      const reportCount=company.reports.length, pending=company.reports.filter(r=>r.stage<5).length
      const p={company,values,source:setSource}
      const go=(destination:string)=>open(companyPath(project.id,company.id,destination))
      const latest=analysisYears([company]).at(-1)
      if(module==="Documents")body=<Documents key={route} company={company} update={updateCompany} go={go} Picker={FilePicker} sourceReport={parts[5]} sourcePage={Number(parts[6])||undefined}/>
      else if(module==="Edit company")body=<Section title="Company information" description="Changes apply across all projects linked to this company."><CompanyForm company={company} available={[]} submit={next=>{updateCompany(next,"Company information updated");open(companyPath(project.id,company.id))}} attach={()=>{}}/></Section>
      else if(module==="Market Data")body=<MarketDataWorkspace key={company.id} company={company} update={updateCompany}/>
      else if(module==="Financial Statements")body=<Statements key={company.id} {...p} openReports={()=>go("Documents")}/>
      else if(module==="Ratio Analysis")body=<RatioAnalysis key={company.id} {...p} openReports={()=>go("Documents")}/>
      else if(module==="Trend Analysis")body=<HistoryAnalysis key={company.id} companies={[company]} values={values} source={setSource}/>
      else if(module==="Research Notes")body=<Notes key={`${project.id}-${company.id}`} project={project} company={company} companies={linked} onChange={(notes,label)=>updateProject(project.id,{notes},label)}/>
      else if(module==="Valuation")body=<ValuationWorkspace key={company.id} company={company} assumptions={project.valuations?.[company.id]} onChange={valuation=>updateProject(project.id,{valuations:{...project.valuations,[company.id]:valuation}},"Valuation assumptions updated")}/>
      else if(module==="Investment Intelligence")body=<InvestmentIntelligence key={company.id} {...p} openReports={()=>go("Documents")}/>
      else if(["Cost & Economics","Operational Analysis","Earnings Quality"].includes(module))body=<ExtraAnalysis module={module} {...p}/>
      else body=<><Summary items={[["Reporting period",reportingPeriod([company])],["Reports selected",String(reportCount)],["Pending verification",String(pending)],["Latest approved year",latest?.toString()??"Not available"]]}/><div className="mb-1 flex items-center justify-between gap-2"><h2 className="text-base font-bold">Company performance</h2><p className="text-xs text-muted">Latest approved reporting year</p></div>{latest!==undefined?<Section title="Performance at a glance" description={`${company.example!==undefined?"Illustrative ":""}FY ${latest} · ${company.currency} millions`}><Summary items={["Revenue","Operating Profit","Net Profit","Operating Cash Flow"].map(key=>[key,fmt(values(company,latest)?.[key])])}/></Section>:<Section title="Prepare this company for analysis" description="Approve at least one report to populate statements, ratios, and charts."><button className={primary} onClick={()=>go("Documents")}>Open reports <Icon name="arrow" size={16}/></button></Section>}<Section title="Explore company analysis" description="Choose a focused area of research. Start with statements and ratios, then move into valuation and investment interpretation."><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{modules.slice(1).map(m=><button key={m} className={`${button} justify-between text-left`} onClick={()=>go(m)}>{m}<Icon name="next" size={15}/></button>)}</div></Section></>
    }
    else if(projectView==="compare")body=<HistoryAnalysis key={project.id} companies={project.pilot?linked.slice(0,3).map(c=>({...c,reports:c.reports.filter(r=>!r.preview)})):linked} compare values={values} source={setSource}/>
    else if(projectView==="notes")body=<Notes key={project.id} project={project} companies={linked} onChange={(notes,label)=>updateProject(project.id,{notes},label)}/>
    else if(projectView==="thesis")body=<><Thesis key={project.id} project={project} onChange={thesis=>updateProject(project.id,{thesis})}/><Conclusions key={`${project.id}-evidence`} project={project} companies={linked} change={conclusions=>updateProject(project.id,{conclusions})} openSource={openCitation}/></>
    else body=<>
      <Summary items={[["Companies",String(linked.length)],["Reporting period",reportingPeriod(linked)],["Reports selected",String(reports.length)],["Reports reviewed",`${reports.filter(r=>r.stage>=5).length} / ${reports.length}`]]}/>
      {project.pilot&&<PilotProgress project={project} companies={linked} openCompany={c=>open(companyPath(project.id,c.id,"Documents"))} openCompare={()=>open(`${projectBase}/compare`)} openThesis={()=>open(`${projectBase}/thesis`)}/>}
      <Section title="Companies in this project" description="Access company-level analysis without leaving your project context." action={addButton}><CompanyList companies={linked} open={openCompany}/></Section>
      <div className="grid gap-4 xl:grid-cols-2"><Section title="Available analysis" description="Open a company dataset or compare companies at project level."><div className="flex flex-wrap gap-2">{linked[0]&&<button className={button} onClick={()=>open(companyPath(project.id,linked[0].id,"Financial Statements"))}>Financial Statements</button>}<button className={button} onClick={()=>open(`${projectBase}/compare`)}>Compare companies</button><button className={button} onClick={()=>open(`${projectBase}/notes`)}>Research notes</button></div><p className="mt-3 text-sm text-muted">{reports.filter(r=>r.stage===4).length} awaiting verification · {reports.filter(r=>r.stage===-1||r.stage>0&&r.stage<4).length} interrupted or in-process tasks</p></Section><Section title="Recent research activity" description={`Last updated ${displayDate(project.updated)}`} action={<button className={button} onClick={()=>setShowHistory(true)}>Version history</button>}>{project.history.length?<ul className="space-y-2 text-sm">{project.history.slice(0,3).map((h,i)=><li key={i} className="flex justify-between gap-3"><span>{h.label}</span><span className="shrink-0 text-muted">{displayDate(h.date)}</span></li>)}</ul>:<p className="text-sm text-muted">No changes recorded yet.</p>}</Section></div>
    </>
    content=<div className={roomy}><Heading eyebrow={company?`${company.symbol||"Symbol not set"} · ${company.basis} · ${company.currency}`:project.category} title={company?company.name:projectView==="add"?"Add Company":project.name} description={company?`${company.sector||"Company research"} · ${project.name}`:project.description||"A workspace to verify disclosures and develop investment research."} actions={company?<><button className={button} onClick={()=>open(projectBase)}>Project overview</button><button className={primary} onClick={()=>open(companyPath(project.id,company.id,"Documents"))}><Icon name="upload" size={17}/> Reports</button></>:projectView==="add"?<button className={button} onClick={()=>open(projectBase)}>Cancel</button>:<><button className={button} onClick={()=>open(`${projectBase}/edit`)}>Edit project</button><button className={button} onClick={()=>downloadProjectExport(project,linked,"csv")}>Export CSV</button><button className={button} onClick={()=>downloadProjectExport(project,linked,"json")}>Export JSON</button><button className={button} onClick={()=>open(`${projectBase}/report`)}>Print Report</button>{addButton}</>}/>
      {project.demo?<p className={badge}>Illustrative project · Not actual PSX financial information</p>:(company?[company]:linked).some(c=>c.reports.some(r=>r.preview&&approved(r)))&&<p className={badge}>Includes preview figures · Not reported financial data</p>}
      {company?<Tabs label="Company analysis navigation" items={[...modules,"Edit company"]} value={module} change={m=>open(companyPath(project.id,company.id,m))}/>:projectView!=="add"&&<Tabs label="Project navigation" items={Object.values(projectTabLabels)} value={projectTabLabels[projectView]} change={label=>{const key=Object.keys(projectTabLabels).find(k=>projectTabLabels[k]===label);open(key==="overview"?projectBase:`${projectBase}/${key}`)}}/>}
      {body}
    </div>
  }
  else if(["compare","notes","thesis"].includes(route))content=<div className={roomy}><Heading title={navLabels[route]} description="Choose a research project to continue in the right context."/><Section title="Choose a project">{research.projects.length?<div className="flex flex-wrap gap-2">{research.projects.map(p=><button key={p.id} className={button} onClick={()=>open(`project/${p.id}/${route}`)}>{p.name}<Icon name="arrow" size={16}/></button>)}</div>:<Empty title="Start with a research project" description="Your comparisons, notes and thesis stay associated with the project you select." action={newButton}/>}</Section></div>
  else content=<Section title="Workspace destination not found"><Empty title="This view is unavailable" description="The project may have been removed from this browser." action={<button className={button} onClick={()=>open("home")}>Return home</button>}/></Section>

  if(route==="login"){open("home");return null}
  return <div className="min-h-dvh bg-canvas text-ink">
    <a href="#main-content" onClick={e=>{e.preventDefault();document.getElementById("main-content")?.focus()}} className="sr-only z-50 rounded-lg bg-white px-4 py-3 font-semibold text-brand focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to main content</a>
    <aside aria-label="Main sidebar" className="fixed inset-y-0 left-0 z-20 hidden w-[226px] flex-col overflow-y-auto border-r border-[#443252] bg-[linear-gradient(170deg,#261a35,#20172d_60%)] px-3.5 py-5 text-white lg:flex">{sidebar}</aside>
    {mobile&&<Dialog title="BizPoint navigation" close={()=>setMobile(false)}><div className="rounded-xl bg-navy p-3 text-white">{sidebar}</div></Dialog>}
    <div className="lg:pl-[226px]">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line bg-white px-4 py-1.5 shadow-[0_1px_3px_#26133e07] sm:px-6 xl:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-2"><button className={`${button} lg:hidden`} aria-label="Open navigation" aria-expanded={mobile} onClick={()=>setMobile(true)}><Icon name="menu"/></button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm"><button className="hidden min-h-11 items-center font-medium text-muted hover:text-brand sm:inline-flex" onClick={()=>open("home")}>Home</button><span className="hidden text-muted sm:inline"><Icon name="next" size={14}/></span>{project&&<><button className="hidden min-h-11 max-w-48 truncate text-left font-medium text-muted hover:text-brand md:block" onClick={()=>open(`project/${project.id}`)}>{project.name}</button><span className="hidden text-muted md:inline"><Icon name="next" size={14}/></span></>}<span className="truncate font-semibold" aria-current="page">{company?`${company.name} / ${module}`:project?projectView==="overview"?"Project Overview":projectView==="add"?"Add Company":navLabels[projectView]??"Edit project":navLabels[route]??"Workspace"}</span></nav>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">{project&&<span className="hidden items-center gap-1.5 text-sm text-muted sm:inline-flex"><Icon name={save.startsWith("Saved")?"check":"clock"} size={15}/>{save}</span>}<button onClick={()=>open("profile")} className="flex min-h-11 items-center gap-2 rounded-lg px-1.5 text-left hover:bg-canvas" aria-label="Open account"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-sm font-bold text-brand">{profile.name&&profile.name!=="Researcher"?profile.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join("").toUpperCase():"BP"}</span><span className="hidden max-w-28 truncate text-sm font-semibold xl:inline">{profile.name&&profile.name!=="Researcher"?profile.name:"Account"}</span><Icon name="down" size={14}/></button></div>
      </header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1520px] px-4 py-5 sm:px-6 sm:py-7 xl:px-8">{content}
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm text-muted"><span>BizPoint · Financial disclosure research</span><span role="status" className="flex items-center gap-1.5"><Icon name={save.startsWith("Saved")?"check":"clock"} size={15}/>{save}</span></footer>
      </main>
    </div>
    {source&&<SourceDialog point={source} close={()=>setSource(null)} openPage={(reportId,page)=>openCitation({companyId:source.company.id,reportId,metric:source.name,page,value:source.value})} correct={value=>{
      const label=`${source.company.name} · ${source.name} FY${source.year}: ${fmt(source.value)} → ${fmt(value)}`
      const report=source.company.reports.find(r=>approved(r)&&+r.year===source.year)
      if(report?.figures?.[source.name])updateCompany({...source.company,reports:source.company.reports.map(r=>r.id===report.id?{...r,figures:{...r.figures,[source.name]:{...r.figures?.[source.name],value}}}:r)},label)
      else mutate(state=>({...state,overrides:{...state.overrides,[`${source.company.id}:${source.year}:${source.name}`]:value},projects:state.projects.map(p=>p.id===project?.id?{...p,updated:now(),history:[{label,date:now()},...p.history].slice(0,30)}:p)}))
    }}/>}
    {showHistory&&project&&<Dialog title="Research version history" close={()=>setShowHistory(false)}><p className="mb-3 text-sm text-muted">Recorded project changes and illustrative data corrections in this browser. This is an activity log, not a restore tool.</p>{project.history.length?<ul className="divide-y divide-line">{project.history.map((h,i)=><li key={i} className="py-2 text-sm"><p className="font-semibold">{h.label}</p><p className="text-muted">{displayDate(h.date)}</p></li>)}</ul>:<p className="text-sm text-muted">No project changes yet.</p>}</Dialog>}
    {reset&&<Dialog title="Clear local workspace data?" close={()=>setReset(false)}><p className="mb-4 text-sm text-muted">All projects, report names, research drafts and preferences stored in this browser will be removed.</p><div className="flex flex-wrap gap-2"><button className={primary} onClick={()=>{mutate(()=>emptyResearch);setReset(false);open("home")}}>Clear local data</button><button className={button} onClick={()=>setReset(false)}>Cancel</button></div></Dialog>}
  </div>
}

function Summary({items}:{items:string[][]}){
  return <dl className="grid gap-3 min-[430px]:grid-cols-2 xl:grid-cols-4">{items.map(([name,value],i)=><div key={name} className={`${card} flex items-start gap-3 p-4`}><span className={iconTile}><Icon name={(["building","clock","statement","shield"])[i%4]} size={18}/></span><div className="min-w-0"><dt className="text-sm font-medium text-muted">{name}</dt><dd className="mt-1 text-xl font-bold tracking-tight break-words tabular-nums">{value}</dd></div></div>)}</dl>
}
