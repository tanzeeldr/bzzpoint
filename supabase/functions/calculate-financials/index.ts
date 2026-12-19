import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { calculateRatio, financialRatios, CALCULATION_ENGINE_VERSION, FORMULA_VERSION } from "../../../src/financial-intelligence.ts"
import type { CalculationResult } from "../../../src/financial-intelligence.ts"

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"}
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}})
const metricByInput:Record<string,string>={
 "Current Assets":"current_assets","Current Liabilities":"current_liabilities","Inventory":"inventory","Cash":"cash_and_equivalents",
 "Gross Profit":"gross_profit","Revenue":"revenue","Operating Profit":"operating_profit","Net Profit":"profit_after_tax",
 "Equity":"total_equity","Total Assets":"total_assets","After-tax Operating Profit":"after_tax_operating_profit",
 "Debt":"total_debt","Total Liabilities":"total_liabilities","Interest Expense":"interest_expense","Cost of Sales":"cost_of_sales",
 "Receivables":"receivables","Operating Cash Flow":"operating_cash_flow","Capital Expenditure":"capital_expenditure"
}
type Figure={id:string;metric_code:string;value:number|string;period_label:string;page_number:number|null;evidence_excerpt:string}
const sha256=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,"0")).join("")

Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors})
 if(req.method!=="POST")return json({error:"Method not allowed"},405)
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\\s+/i,"")
 if(!token)return json({error:"Authentication is required."},401)
 const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
 if(!url||!serviceKey)return json({error:"Calculation service is not configured."},500)
 const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data:userData,error:userError}=await admin.auth.getUser(token)
 if(userError||!userData.user)return json({error:"Your session is invalid or expired."},401)
 let body:{datasetVersionId?:string}
 try{body=await req.json()}catch{return json({error:"A JSON request body is required."},400)}
 if(!body.datasetVersionId||!/^[0-9a-f-]{36}$/i.test(body.datasetVersionId))return json({error:"A valid datasetVersionId is required."},400)

 const {data:contributor,error:contributorError}=await admin.from("contributors").select("id").eq("auth_user_id",userData.user.id).is("deleted_at",null).maybeSingle()
 if(contributorError||!contributor)return json({error:"No active BizPoint contributor profile was found."},403)
 const {data:dataset,error:datasetError}=await admin.from("dataset_versions").select("id,report_id,status,approval_method,approved_at").eq("id",body.datasetVersionId).maybeSingle()
 if(datasetError||!dataset)return json({error:"Dataset version not found."},404)
 if(dataset.status!=="approved"||!dataset.approved_at)return json({error:"Only approved dataset versions can be calculated."},409)
 const {data:report,error:reportError}=await admin.from("company_reports").select("id,company_id,currency,reporting_basis").eq("id",dataset.report_id).is("deleted_at",null).maybeSingle()
 if(reportError||!report)return json({error:"Source report not found."},404)
 const {data:company,error:companyError}=await admin.from("companies").select("id,owner_contributor_id,deleted_at").eq("id",report.company_id).maybeSingle()
 if(companyError||!company||company.deleted_at||company.owner_contributor_id!==contributor.id)return json({error:"You do not have access to this company's dataset."},403)

 const {data:figures,error:figureError}=await admin.from("financial_figures").select("id,metric_code,value,period_label,page_number,evidence_excerpt").eq("dataset_version_id",dataset.id)
 if(figureError)return json({error:"Could not load approved financial figures."},500)
 const {data:definitions,error:definitionError}=await admin.from("calculation_definitions").select("id,code").eq("is_active",true)
 if(definitionError)return json({error:"Calculation definitions are unavailable."},500)
 const definitionByCode=new Map((definitions??[]).map(d=>[d.code,d]))
 const metricCodes=new Map(Object.entries(metricByInput).map(([label,code])=>[code,label]))
 const figureRows:Figure[]=(figures??[]) as Figure[]
 const periods=new Map<string,Figure[]>()
 for(const figure of figureRows){const key=figure.period_label||"unspecified";periods.set(key,[...(periods.get(key)??[]),figure])}
 if(!periods.size)return json({error:"This approved dataset contains no normalized financial figures."},422)

 let created=0,alreadyPresent=0
 const results:Record<string,unknown>[]=[]
 for(const [periodLabel,periodFigures] of periods){
  const sourceByLabel=new Map<string,Figure>(),duplicates=new Set<string>()
  for(const figure of periodFigures){const label=metricCodes.get(figure.metric_code);if(!label)continue;if(sourceByLabel.has(label))duplicates.add(label);else sourceByLabel.set(label,figure)}
  for(const definition of financialRatios){
   const dbDefinition=definitionByCode.get(definition.code)
   if(!dbDefinition)continue
   const inputs:Record<string,number>={}
   const inputRows:{financial_figure_id:string;input_code:string;input_value_snapshot:number}[]=[]
   for(const inputName of definition.inputs){const figure=sourceByLabel.get(inputName);if(figure&&!duplicates.has(inputName)){inputs[inputName]=Number(figure.value);inputRows.push({financial_figure_id:figure.id,input_code:inputName,input_value_snapshot:Number(figure.value)})}}
   const result:CalculationResult=definition.inputs.some(name=>duplicates.has(name))
    ?{code:definition.code,name:definition.name,status:"invalid_inputs",unit:definition.unit,expression:definition.expression,inputs,missingInputs:[],explanation:"Multiple source figures map to the same canonical input; resolve the mapping before calculating."}
    :calculateRatio(definition,inputs)
   const fingerprint=await sha256(JSON.stringify({datasetVersionId:dataset.id,periodLabel,engine:CALCULATION_ENGINE_VERSION,formulaVersion:FORMULA_VERSION,code:definition.code,inputs:inputRows.map(row=>[row.financial_figure_id,row.input_code,row.input_value_snapshot]),result:result.value??null,status:result.status}))
   const provenance={engineVersion:CALCULATION_ENGINE_VERSION,formulaVersion:FORMULA_VERSION,formula:definition.expression,periodLabel,currency:report.currency,accountingBasis:report.reporting_basis,approvalMethod:dataset.approval_method,approvedAt:dataset.approved_at,inputs:inputRows.map(row=>({...row,page:periodFigures.find(f=>f.id===row.financial_figure_id)?.page_number??null,evidence:periodFigures.find(f=>f.id===row.financial_figure_id)?.evidence_excerpt??null}))}
   const {data:persisted,error:persistError}=await admin.rpc("persist_calculation_result",{p_result:{
    company_id:report.company_id,calculation_definition_id:dbDefinition.id,calculation_version:FORMULA_VERSION,period_label:periodLabel,value:result.value??null,result_status:result.status,
    dataset_version_id:dataset.id,engine_version:CALCULATION_ENGINE_VERSION,formula_expression:definition.expression,formula_version:FORMULA_VERSION,input_snapshot:inputs,provenance,source_fingerprint:fingerprint
   },p_inputs:inputRows})
   if(persistError||!persisted?.length)return json({error:"Could not persist a calculation and its source links atomically.",detail:persistError?.message??"No persistence result returned."},500)
   if(persisted[0].already_exists)alreadyPresent++;else created++
   results.push({code:definition.code,period:periodLabel,status:result.status,value:result.value??null,alreadyPresent:persisted[0].already_exists})
  }
 }
 return json({datasetVersionId:dataset.id,created,alreadyPresent,results,engineVersion:CALCULATION_ENGINE_VERSION,formulaVersion:FORMULA_VERSION})
})
