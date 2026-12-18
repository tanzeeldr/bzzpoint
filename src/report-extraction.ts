import type { Evidence } from "./research-data"
const aliases:Record<string,string> = {
  "Revenue":"revenue|net revenue|sales|net sales|revenue from contracts with customers|turnover",
  "Cost of Sales":"cost of sales|cost of revenue|cost of goods sold",
  "Gross Profit":"gross profit|gross loss",
  "Operating Profit":"operating profit|operating loss|profit from operations|profit from operation",
  "Net Profit":"net profit|net loss|profit after tax|profit after taxation|profit for the year|loss for the year|profit for the period",
  "Cash":"cash|cash and cash equivalents|cash and bank balances",
  "Receivables":"trade receivables|trade debts|accounts receivable|receivables",
  "Inventory":"inventory|inventories|stock in trade|stock-in-trade",
  "Current Assets":"total current assets|current assets",
  "Total Assets":"total assets","Current Liabilities":"total current liabilities|current liabilities",
  "Total Liabilities":"total liabilities","Debt":"total debt|total borrowings",
  "Equity":"total equity|total shareholders. equity|shareholders. equity",
  "Operating Cash Flow":"net cash from operating activities|net cash generated from operating activities|net cash used in operating activities|net cash flows from operating activities|operating cash flow",
  "Capital Expenditure":"capital expenditure|purchase of property, plant and equipment|additions to property, plant and equipment",
  "Distributions":"dividends paid|dividends","Opening Equity":"opening equity",
  "Interest Expense":"interest expense|finance cost|finance costs","Materials":"raw materials consumed|raw material consumed","Energy":"fuel and power|power and fuel|energy costs","Employee Costs":"employee costs|salaries, wages and benefits","Depreciation":"depreciation",
}
const patterns=Object.entries(aliases).map(([key,labels])=>[key,new RegExp(`^(?:${labels.split("|").sort((a,b)=>b.length-a.length).join("|")})(?=\\s|:|$)[: ]*`,"i")] as const)
export function candidatesFromLines(lines:{page:number;text:string}[]){
  const result:Record<string,Evidence[]>={}
  for(const {page,text} of lines){
    const row=text.trim().replace(/\s+/g," ").replace(/^[•*]\s*/,"")
    for(const [name,pattern] of patterns){
      const match=pattern.exec(row)
      if(!match)continue
      const remainder=row.slice(match[0].length)
      if(!/^[\d(−+\-]/.test(remainder))continue
      const tokens=remainder.match(/\(\s*[\d,]+(?:\.\d+)?\s*\)|[−+\-]?[\d,]+(?:\.\d+)?/g)??[]
      for(const token of tokens.slice(0,4)){
        let value=Number(token.replace(/[,\s)]/g,"").replace(/[−(]/g,"-"))
        if(/\bloss\b|\bused in\b/i.test(match[0])&&value>0)value=-value
        if(!Number.isFinite(value))continue
        const list=result[name]??=[]
        if(list.length<24&&!list.some(v=>v.page===page&&v.excerpt===row&&v.value===value))list.push({page,value,excerpt:row.slice(0,220)})
      }
      break
    }
  }
  return result
}

export function prefillFigures(candidates:Record<string,Evidence[]>, existing:Record<string,Evidence> = {}, reportingYear?:string) {
  const figures={...existing}
  for(const [field,choices] of Object.entries(candidates)){
    if(figures[field]||!choices.length)continue
    const row=choices.filter(choice=>choice.page===choices[0].page&&choice.excerpt===choices[0].excerpt)
    const first=row[0]
    // A short leading integer with two following amounts is commonly a note reference.
    const noteLike=row.length>=3&&Number.isInteger(first.value)&&Math.abs(first.value)>0&&Math.abs(first.value)<100&&row.slice(1,3).every(choice=>Math.abs(choice.value)>=100)
    const suggested=row[noteLike?1:0]
    // Do not prefill a bare year reference in place of a monetary amount.
    if(row.length===1&&reportingYear&&String(suggested.value)===reportingYear)continue
    figures[field]=suggested
  }
  return figures
}

export async function openLocalPdf(file:File){
  const pdf=await import("pdfjs-dist")
  const worker=await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  pdf.GlobalWorkerOptions.workerSrc=worker.default
  return pdf.getDocument({data:await file.arrayBuffer(),useSystemFonts:true,enableXfa:false})
}

export async function extractReport(file:File,progress:(done:number,total:number)=>void){
  const task=await openLocalPdf(file)
  try{
    const doc=await task.promise
    const lines:{page:number;text:string}[]=[]
    for(let pageNo=1;pageNo<=doc.numPages;pageNo++){
      const page=await doc.getPage(pageNo), content=await page.getTextContent()
      const rows=new Map<number,{x:number;text:string}[]>()
      for(const item of content.items){
        if(!("str" in item)||!item.str.trim())continue
        const y=Math.round(item.transform[5]/2)*2
        const row=rows.get(y)??[]
        row.push({x:item.transform[4],text:item.str})
        rows.set(y,row)
      }
      for(const [,row] of [...rows].sort(([a],[b])=>b-a))lines.push({page:pageNo,text:row.sort((a,b)=>a.x-b.x).map(item=>item.text).join(" ")})
      page.cleanup()
      progress(pageNo,doc.numPages)
    }
    return candidatesFromLines(lines)
  }finally{await task.destroy()}
}
