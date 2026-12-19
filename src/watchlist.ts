import type { Company } from "./research-data"
import { approved } from "./research-data"
export type AlertMetric="Market Price"|"Revenue"|"Net Profit"|"Operating Cash Flow"|"Net Profit Margin"
export type AlertCondition="above"|"below"
export type WatchlistItem={id:string;companyId:string;addedAt:string;note?:string}
export type AlertRule={id:string;companyId:string;metric:AlertMetric;condition:AlertCondition;threshold:number;enabled:boolean;lastMatched?:boolean;lastValue?:number;lastEvaluatedAt?:string}
export type AlertEvent={id:string;ruleId:string;companyId:string;metric:AlertMetric;condition:AlertCondition;threshold:number;observedValue:number;createdAt:string;read:boolean;message:string}
export function currentAlertValue(company:Company,metric:AlertMetric):number|undefined{
 if(metric==="Market Price")return [...(company.marketData??[])].sort((a,b)=>b.date.localeCompare(a.date))[0]?.close
 const report=[...company.reports].filter(r=>approved(r)&&!r.preview).sort((a,b)=>Number(b.year)-Number(a.year))[0]
 if(!report?.figures)return undefined
 const figures=Object.fromEntries(Object.entries(report.figures).map(([name,evidence])=>[name,evidence.value]))
 if(metric==="Net Profit Margin"){const revenue=figures.Revenue,profit=figures["Net Profit"];return revenue!==undefined&&revenue!==0&&profit!==undefined?profit/revenue*100:undefined}
 return figures[metric]
}
export function evaluateAlert(rule:Pick<AlertRule,"metric"|"condition"|"threshold">,company:Company){
 const value=currentAlertValue(company,rule.metric)
 if(value===undefined||!Number.isFinite(value)||!Number.isFinite(rule.threshold))return {value,matched:undefined as boolean|undefined}
 return {value,matched:rule.condition==="above"?value>=rule.threshold:value<=rule.threshold}
}
