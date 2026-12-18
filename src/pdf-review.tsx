import { useEffect, useRef, useState } from "react"
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist"
import { openLocalPdf } from "./report-extraction"
import { badge, button, card, Icon, iconTile } from "./research-ui"

export function PdfReview({file,page,setPage,attach}:{file?:File;page:number;setPage:(p:number)=>void;attach:(f:File)=>void}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [doc,setDoc]=useState<PDFDocumentProxy|null>(null)
  const [zoom,setZoom]=useState(1)
  const [error,setError]=useState("")
  const [pageError,setPageError]=useState("")
  useEffect(()=>{
    let closed=false
    let destroy:(()=>Promise<void>)|undefined
    setDoc(null);setError("")
    if(file)void openLocalPdf(file).then(async task=>{
      if(closed){await task.destroy();return}
      destroy=()=>task.destroy()
      const pdf=await task.promise
      if(!closed)setDoc(pdf)
    }).catch(()=>{if(!closed)setError("This PDF couldn’t be displayed. Try an unlocked copy.")})
    return()=>{closed=true;void destroy?.()}
  },[file])
  const current=Math.max(1,Math.min(page,doc?.numPages??page))
  useEffect(()=>{
    let closed=false
    let rendering:RenderTask|undefined
    setPageError("")
    if(doc&&canvas.current)void doc.getPage(current).then(pdfPage=>{
      const element=canvas.current
      if(closed||!element)return
      const viewport=pdfPage.getViewport({scale:1.25*zoom})
      element.width=Math.ceil(viewport.width);element.height=Math.ceil(viewport.height)
      rendering=pdfPage.render({canvas:element,viewport})
      return rendering.promise
    }).catch(()=>{if(!closed)setPageError("This page couldn’t be rendered.")})
    return()=>{closed=true;rendering?.cancel()}
  },[doc,current,zoom])
  return <aside className={card} aria-label="Source PDF">
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl border-b border-line bg-canvas p-3"><div className="flex min-w-0 items-center gap-2"><span className={iconTile}><Icon name="statement" size={17}/></span><div><h3 className="text-sm font-bold">Source document</h3><p className="text-sm text-muted">{doc?`Page ${current} of ${doc.numPages}`:page>1?`Requested page ${page}`:"Annual report PDF"}</p></div></div><label className={`${button} cursor-pointer focus-within:ring-2 focus-within:ring-brand`}>{file?"Attach another copy":"Attach PDF"}<input className="sr-only" aria-label="Attach source PDF" type="file" accept=".pdf,application/pdf" onChange={e=>{const next=e.target.files?.[0];if(next)attach(next);e.target.value=""}}/></label></div>
    {doc?<><div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-2">
      <div className="flex gap-1" role="group" aria-label="Page navigation"><button className={button} disabled={current<=1} onClick={()=>setPage(current-1)}>Previous</button><button className={button} disabled={current>=doc.numPages} onClick={()=>setPage(current+1)}>Next</button></div><div className="flex items-center gap-1" role="group" aria-label="PDF zoom"><button className={`${button} w-11 px-0`} aria-label="Zoom out" disabled={zoom<=1} onClick={()=>setZoom(Math.max(1,zoom-.25))}>−</button><span className={badge}>{Math.round(zoom*100)}%</span><button className={`${button} w-11 px-0`} aria-label="Zoom in" disabled={zoom>=2} onClick={()=>setZoom(Math.min(2,zoom+.25))}>+</button></div>
    </div>{page>doc.numPages&&<p role="status" className="p-3 text-sm text-muted">The cited page is outside this PDF. Check that the correct copy is attached.</p>}{pageError&&<p role="alert" className="p-3 text-sm text-muted">{pageError}</p>}<div tabIndex={0} role="region" aria-label="Scrollable PDF page" className="h-[min(52vh,460px)] overflow-auto rounded-b-2xl bg-[#eee9f4] p-3 lg:h-[min(66vh,680px)]"><canvas ref={canvas} role="img" aria-label={`PDF page ${current}`} className="mx-auto block bg-white shadow-sm" style={{width:`${zoom*100}%`}}/></div></>:<div className="p-5 text-sm leading-relaxed text-muted"><p role="status">{error||(file?"Opening PDF…":"Attach the original PDF to inspect cited pages. Original files aren’t retained after reload.")}</p></div>}
  </aside>
}
