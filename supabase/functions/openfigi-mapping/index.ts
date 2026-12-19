import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"}
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}})
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors})
 if(req.method!=="POST")return json({error:"Method not allowed"},405)
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"")
 const apiKey=req.headers.get("apikey")??""
 if(!token||!apiKey)return json({error:"Sign in is required."},401)
 const url=Deno.env.get("SUPABASE_URL")
 if(!url)return json({error:"Service is not configured."},500)
 const authClient=createClient(url,apiKey,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data:userData,error:userError}=await authClient.auth.getUser(token)
 if(userError||!userData.user)return json({error:"Your session is invalid or expired."},401)
 let body:{ticker?:string;exchangeCode?:string}
 try{body=await req.json()}catch{return json({error:"A JSON request body is required."},400)}
 const ticker=String(body.ticker??"").trim().toUpperCase(),exchangeCode=String(body.exchangeCode??"").trim().toUpperCase()
 if(!/^[A-Z0-9.^_-]{1,24}$/.test(ticker))return json({error:"Enter a valid ticker symbol."},400)
 if(exchangeCode&&!/^[A-Z0-9]{1,8}$/.test(exchangeCode))return json({error:"Invalid exchange code."},400)
 const upstream=await fetch("https://api.openfigi.com/v3/mapping",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify([{idType:"TICKER",idValue:ticker,...(exchangeCode?{exchCode:exchangeCode}:{})}])})
 const data=await upstream.json().catch(()=>null)
 if(!upstream.ok)return json({error:upstream.status===429?"OpenFIGI rate limit reached. Try again shortly.":"OpenFIGI lookup failed ("+upstream.status+").",retryable:upstream.status===429||upstream.status>=500},upstream.status===429?429:502)
 const matches=Array.isArray(data?.[0]?.data)?data[0].data:[]
 return json({provider:"OpenFIGI",ticker,matchCount:matches.length,matches:matches.slice(0,10).map((item:Record<string,unknown>)=>({name:String(item.name??""),ticker:String(item.ticker??ticker),exchangeCode:String(item.exchCode??""),securityType:String(item.securityType??""),marketSector:String(item.marketSector??""),compositeFigi:String(item.compositeFIGI??""),shareClassFigi:String(item.shareClassFIGI??""),figi:String(item.figi??"")}))})
})
