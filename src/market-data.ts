export type MarketBar = {
 date:string; open:number; high:number; low:number; close:number; volume:number;
 currency:string; sourceName:string; sourceUrl?:string; importedAt:string
}
export type ParsedMarketBar = Omit<MarketBar,"currency"|"sourceName"|"sourceUrl"|"importedAt">
type CsvRow={cells:string[];line:number}
function rowsFromCsv(source:string):CsvRow[]{
 const rows:CsvRow[]=[];let cells:string[]=[],cell="",quoted=false,line=1,rowLine=1
 for(let i=0;i<source.length;i++){
  const ch=source[i]
  if(quoted){if(ch==='"'&&source[i+1]==='"'){cell+='"';i++}else if(ch==='"')quoted=false;else{cell+=ch;if(ch==="\n")line++}}
  else if(ch==='"')quoted=true
  else if(ch===","){cells.push(cell.trim());cell=""}
  else if(ch==="\n"){cells.push(cell.trim());if(cells.some(v=>v!==""))rows.push({cells,line:rowLine});cells=[];cell="";line++;rowLine=line}
  else if(ch!=="\r")cell+=ch
 }
 if(quoted)throw new Error("CSV contains an unclosed quoted field.")
 cells.push(cell.trim());if(cells.some(v=>v!==""))rows.push({cells,line:rowLine})
 return rows
}
const norm=(s:string)=>s.trim().toLowerCase().replace(/[ _-]+/g,"")
const dateOk=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
export function parseMarketDataCsv(source:string):{records:ParsedMarketBar[];errors:string[]}{
 if(source.length>5*1024*1024)return {records:[],errors:["CSV exceeds the 5 MiB import limit."]}
 let rows:CsvRow[]
 try{rows=rowsFromCsv(source)}catch(error){return {records:[],errors:[error instanceof Error?error.message:"Unable to parse CSV."]}}
 if(!rows.length)return {records:[],errors:["CSV is empty."]}
 const headers=rows[0].cells.map(norm),required=["date","open","high","low","close","volume"]
 const indexes=Object.fromEntries(required.map(name=>[name,headers.indexOf(name)]))
 const missing=required.filter(name=>indexes[name]<0)
 if(missing.length)return {records:[],errors:["Missing required columns: "+missing.join(", ")+"."]}
 const errors:string[]=[],records:ParsedMarketBar[]=[],seen=new Set<string>()
 if(rows.length-1>5000)return {records:[],errors:["CSV exceeds the 5,000-row import limit."]}
 for(const row of rows.slice(1)){
  const get=(name:string)=>row.cells[indexes[name]]??""
  const date=get("date"),raw=Object.fromEntries(["open","high","low","close","volume"].map(name=>[name,get(name)]))
  if(row.cells.length!==headers.length){errors.push("Line "+row.line+": column count does not match the header.");continue}
  if(Object.values(raw).some(value=>value.trim()==="")){errors.push("Line "+row.line+": every OHLCV field is required.");continue}
  const nums=Object.fromEntries(Object.entries(raw).map(([name,value])=>[name,Number(value)]))
  if(!dateOk(date)){errors.push("Line "+row.line+": date must use a valid YYYY-MM-DD value.");continue}
  if(seen.has(date)){errors.push("Line "+row.line+": duplicate trading date "+date+".");continue}
  seen.add(date)
  if(Object.values(nums).some(v=>!Number.isFinite(v))){errors.push("Line "+row.line+": prices and volume must be finite numbers.");continue}
  const {open,high,low,close,volume}=nums as Record<string,number>
  if(![open,high,low,close,volume].every(Number.isFinite)||[open,high,low,close,volume].some(v=>v<0)||volume<0||high<Math.max(open,close,low)||low>Math.min(open,close,high)){
   errors.push("Line "+row.line+": invalid OHLCV values; prices/volume cannot be negative and high/low must contain open and close.");continue
  }
  records.push({date,open,high,low,close,volume})
 }
 return {records,errors}
}
export function marketSummary(records:MarketBar[]){
 const ordered=[...records].sort((a,b)=>a.date.localeCompare(b.date))
 if(!ordered.length)return undefined
 const latest=ordered.at(-1)!,prior=ordered.at(-2)
 const year=ordered.filter(row=>row.date>=latest.date.slice(0,4)+"-01-01"&&row.date<=latest.date)
 return {latest,previousClose:prior?.close,change:prior?latest.close-prior.close:undefined,changePercent:prior&&prior.close!==0?(latest.close/prior.close-1)*100:undefined,yearHigh:Math.max(...year.map(row=>row.high)),yearLow:Math.min(...year.map(row=>row.low)),observations:ordered.length}
}
