import type { SupabaseSession } from "./supabase-auth"
export function normalizeOpenFigiTicker(value:string){
 const ticker=value.trim().toUpperCase()
 if(!/^[A-Z0-9.^_-]{1,24}$/.test(ticker))throw new Error("Enter a valid ticker symbol.")
 return ticker
}
export type OpenFigiMatch={name:string;ticker:string;exchangeCode:string;securityType:string;marketSector:string;compositeFigi:string;shareClassFigi:string;figi:string}
export async function lookupOpenFigi(session:SupabaseSession,ticker:string,exchangeCode=""){\n ticker=normalizeOpenFigiTicker(ticker)
 const url=import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/,""),key=import.meta.env.VITE_SUPABASE_ANON_KEY
 if(!url||!key)throw new Error("Supabase is not configured.")
 const response=await fetch(url+"/functions/v1/openfigi-mapping",{method:"POST",headers:{"Content-Type":"application/json",apikey:key,Authorization:"Bearer "+session.access_token},body:JSON.stringify({ticker,exchangeCode})})
 const result=await response.json().catch(()=>({}))
 if(!response.ok)throw new Error(result.error??"OpenFIGI lookup failed.")
 return result as {provider:string;ticker:string;matchCount:number;matches:OpenFigiMatch[]}
}
