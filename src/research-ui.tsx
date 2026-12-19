import { useEffect, useId, useRef } from "react"
import type { ReactNode } from "react"
import { fmt } from "./research-data"

const paths: Record<string, string> = {
  home:"m3 10 9-7 9 7v10H3z M9 20v-6h6v6", folder:"M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10H3z", building:"M3 21h18M6 21V4h12v17M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-5h4v5", statement:"M5 3h11l3 3v15H5zM8 9h8m-8 4h8m-8 4h5",
  compare:"M6 4v16m6-12v12m6-15v15M3 20h18", note:"M13 4H5v16h14v-8m-9 2 2.5-.5 7-7-2-2-7 7z", target:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-5a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-5h.01", book:"M12 6v15m0-15C9 4 6 3 3 4v15c3-1 6 0 9 2 3-2 6-3 9-2V4c-3-1-6 0-9 2Z",
  settings:"M4 7h5m4 0h7M4 17h9m4 0h3M9 4v6m4 4v6", user:"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0", next:"m9 6 6 6-6 6", down:"m6 9 6 6 6-6", arrow:"M4 12h15m-6-6 6 6-6 6", plus:"M12 5v14M5 12h14", upload:"M12 16V4m-4 4 4-4 4 4M4 14v6h16v-6",
  ratio:"M5 19 19 5M8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm8 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z", trend:"m3 17 6-6 4 4 7-8m-5 0h5v5", layers:"m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5M3 16l9 5 9-5", activity:"M2 12h5l3-7 4 14 3-7h5", shield:"M12 22S4 18 4 12V5l8-3 8 3v7c0 6-8 10-8 10Zm-3-10 2 2 4-4",
  clock:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2", search:"M15.5 15.5 21 21m-3-10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z", menu:"M4 6h16M4 12h16M4 18h16", close:"m6 6 12 12M18 6 6 18", check:"m5 12 4 4L19 6", info:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-11v6m0-10h.01", external:"M13 5h6v6m0-6-8 8M10 5H5v14h14v-5",
}
export function Icon({name, size=19}: {name:string; size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name] ?? paths.statement}/></svg>
}
export const card = "min-w-0 rounded-2xl border border-line bg-white shadow-[0_2px_5px_#26133e08]"
export const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[#ddd4e8] bg-white px-3.5 text-sm font-semibold text-ink transition-colors enabled:hover:border-[#bfb0d5] enabled:hover:bg-tint aria-pressed:bg-tint disabled:cursor-not-allowed disabled:border-line disabled:bg-canvas disabled:text-muted"
export const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-brand bg-brand px-4 text-sm font-semibold text-white shadow-[0_2px_4px_#4d28852b] transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:border-line disabled:bg-tint disabled:text-brand-deep disabled:shadow-none"
export const input = "min-h-11 w-full min-w-0 rounded-[10px] border border-[#c6bad5] bg-white px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-brand"
export const badge = "inline-flex w-fit items-center gap-1.5 rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-brand-deep"
export const iconTile = "grid size-10 shrink-0 place-items-center rounded-xl bg-tint text-brand-deep ring-1 ring-inset ring-[#e4d9fb]"
export const statusBadge = (tone:"good"|"pending"|"neutral")=>`${badge} ${tone==="good"?"bg-[#e5f5ed] text-[#1b5c43]":tone==="pending"?"bg-[#fff1d9] text-[#754509]":"bg-canvas text-muted"}`
export function Field({label,children}:{label:string;children:ReactNode}) { return <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">{label}{children}</label> }
export function Heading({eyebrow,title,description,actions}:{eyebrow?:string;title:string;description:string;actions?:ReactNode}) {
  return <div className={`${card} flex flex-wrap items-end justify-between gap-5 bg-[radial-gradient(ellipse_at_top_right,#f0e9ff,transparent_65%)] p-5 sm:p-7`}><div className="min-w-0">{eyebrow && <p className={`${badge} mb-3`}>{eyebrow}</p>}<h1 className="text-[clamp(1.75rem,3vw,2.65rem)] leading-tight font-bold tracking-[-0.052em] break-words">{title}</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">{description}</p></div>{actions && <div className="flex flex-wrap gap-2">{actions}</div>}</div>
}
export function Section({title,description,action,children}:{title:string;description?:string;action?:ReactNode;children:ReactNode}) {
  return <section className={card}><div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-line bg-linear-to-b from-[#fcfaff] to-white px-4 py-4 sm:px-6"><div className="min-w-0"><h2 className="text-lg leading-snug font-bold tracking-tight">{title}</h2>{description && <p className="mt-1 max-w-4xl text-sm leading-relaxed break-words text-muted">{description}</p>}</div>{action}</div><div className="p-4 sm:p-6">{children}</div></section>
}
export function Empty({icon="folder",title,description,action}:{icon?:string;title:string;description:string;action?:ReactNode}) {
  return <div className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#d9cee7] bg-canvas p-5 text-center sm:p-8"><span className={`${iconTile} mb-1 size-12`}><Icon name={icon} size={22}/></span><h3 className="text-base font-bold">{title}</h3><p className="max-w-lg text-sm leading-relaxed text-muted">{description}</p>{action && <div className="mt-2">{action}</div>}</div>
}
export function Dialog({title,close,children}:{title:string;close:()=>void;children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={e=>{ e.preventDefault();close() }} className="fixed inset-0 m-auto max-h-[86dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto rounded-xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-navy/55"><header className="mb-4 flex items-center justify-between gap-3"><h2 id={titleId} className="text-lg font-bold">{title}</h2><button onClick={close} aria-label="Close dialog" className={`${button} w-11 shrink-0 px-0`}><Icon name="close"/></button></header>{children}</dialog>
}
export function Tabs({items,value,change,label}:{items:string[];value:string;change:(item:string)=>void;label:string}) {
  return <nav aria-label={label} className="flex flex-wrap gap-1 rounded-xl border border-line bg-white p-1.5">{items.map(item=><button key={item} aria-current={item===value?"page":undefined} onClick={()=>change(item)} className={`min-h-11 rounded-lg border px-3 text-left text-sm font-semibold transition-colors ${item===value?"border-[#e4d9fb] bg-tint text-brand-deep":"border-transparent text-muted hover:bg-canvas hover:text-ink"}`}>{item}</button>)}</nav>
}
export function Table({head,children}:{head:string[];children:ReactNode}) {
  return <div tabIndex={0} role="region" aria-label={`Scrollable table: ${head[0]}`} className="max-w-full overflow-x-auto rounded-xl border border-line"><table className="w-full border-collapse text-left text-sm tabular-nums"><thead className="border-b border-line bg-[#f3eef9] text-ink"><tr>{head.map((label,i)=><th key={i} scope="col" className={`px-4 py-3 font-semibold whitespace-nowrap ${i?"text-right":""}`}>{label}</th>)}</tr></thead><tbody className="divide-y divide-line [&>tr:nth-child(even)]:bg-[#fcfaff] [&>tr:focus-within]:bg-tint [&>tr:hover]:bg-tint">{children}</tbody></table></div>
}
export const td = "px-3 py-3"
export const chartColors = ["#703fdb","#392052","#397877"]
export function Plot({years,series,mode="Line",unit="",xLabel="Fiscal year",yLabel}:{years:number[];series:{label:string;values:(number|undefined)[]}[]; mode?:string;unit?:string;xLabel?:string;yLabel:string}) {
  const width=760,height=300,right=24,top=22,bottom=66,values=series.flatMap(s=>s.values.filter((v):v is number=>v!==undefined))
  if(!values.length) return <Empty icon="trend" title="No comparable values" description="A chart is available when the selected metric has reported inputs."/>
  const min=Math.min(0,...values),max=Math.max(1,...values)
  const tickLabels=[0,.25,.5,.75,1].map(f=>fmt(min+(max-min)*f,unit))
  const longest=Math.max(...tickLabels.map(label=>label.length))
  const left=Math.max(104,Math.min(190,longest*9+38))
  const x=(i:number)=>left+(width-left-right)*(i+.5)/Math.max(1,years.length)
  const y=(n:number)=>top+(max-n)/(max-min)*(height-top-bottom)
  return <figure className="min-w-0 rounded-xl border border-line bg-canvas p-3 sm:p-4">
    <div className="mb-3 flex flex-wrap gap-3">{series.map((s,i)=><span key={s.label} className="flex items-center gap-2 text-sm font-medium text-muted"><i className="size-2.5 rounded-sm" style={{background:chartColors[i%3]}}/>{s.label}</span>)}</div>
    <div className="overflow-x-auto rounded-lg border border-line bg-white" tabIndex={0} role="region" aria-label="Scrollable chart. Horizontal axis: fiscal year. Vertical axis: selected metric.">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${yLabel} by ${xLabel}. Exact values are available in the data table.`} className="block w-full min-w-[620px]">
        {[0,.25,.5,.75,1].map((f,i)=>{const v=min+(max-min)*f;return <g key={f}><path d={`M${left} ${y(v)}H${width-right}`} stroke="var(--color-line)" strokeDasharray="4 4"/><text x={left-12} y={y(v)+4} textAnchor="end" fontSize="14" fill="var(--color-muted)">{tickLabels[i]}</text></g>})}
        <text x="20" y={height/2} transform={`rotate(-90 20 ${height/2})`} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-ink)">{yLabel}</text>
        {years.map((year,i)=><text key={year} x={x(i)} y={height-39} textAnchor="middle" fontSize="14" fill="var(--color-muted)">{year}</text>)}
        <text x={(left+width-right)/2} y={height-9} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-ink)">{xLabel}</text>
        {series.map((s,j)=>s.values.map((v,i)=>v===undefined?null:mode==="Bar"?<rect key={`${j}-${i}`} x={x(i)-series.length*13/2+j*13} y={Math.min(y(v),y(0))} width="10" height={Math.abs(y(0)-y(v))} rx="2" fill={chartColors[j%3]}><title>{`${s.label}, FY ${years[i]}: ${fmt(v,unit)}`}</title></rect>:<g key={`${j}-${i}`} fill={chartColors[j%3]}>{i>0&&s.values[i-1]!==undefined&&<path d={`M${x(i-1)} ${y(s.values[i-1]!)}L${x(i)} ${y(v)}`} stroke={chartColors[j%3]} strokeWidth="3"/>}<circle cx={x(i)} cy={y(v)} r="4"><title>{`${s.label}, FY ${years[i]}: ${fmt(v,unit)}`}</title></circle></g>))}
      </svg>
    </div>
    <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted"><span><strong className="text-ink">X-axis:</strong> {xLabel}</span><span><strong className="text-ink">Y-axis:</strong> {yLabel}</span><span>Missing years appear as gaps.</span></figcaption>
  </figure>
}