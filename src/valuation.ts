export type ValuationInputs = {
  forecastGrowth:number; discountRate:number; terminalGrowth:number; forecastYears:number;
  netDebt:number; sharesOutstanding:number; currentPrice:number; dividendPerShare:number;
  costOfEquity:number; dividendGrowth:number; earningsPerShare:number; bookValuePerShare:number;
  ebitda:number; peMultiple:number; pbMultiple:number; evEbitdaMultiple:number
}
export const defaultValuationInputs:ValuationInputs={forecastGrowth:8,discountRate:18,terminalGrowth:4,forecastYears:5,netDebt:Number.NaN,sharesOutstanding:Number.NaN,currentPrice:Number.NaN,dividendPerShare:Number.NaN,costOfEquity:18,dividendGrowth:5,earningsPerShare:Number.NaN,bookValuePerShare:Number.NaN,ebitda:Number.NaN,peMultiple:Number.NaN,pbMultiple:Number.NaN,evEbitdaMultiple:Number.NaN}
export type ValuationResult={status:"calculated"|"missing_inputs"|"invalid_inputs";value?:number;explanation:string}
const finite=(v:number)=>Number.isFinite(v)
export function calculateDcf(a:{freeCashFlow:number;growthRate:number;discountRate:number;terminalGrowth:number;forecastYears:number;netDebt:number;sharesOutstanding:number}):ValuationResult&{enterpriseValue?:number;equityValue?:number;terminalValue?:number;presentValueForecast?:number}{
 const {freeCashFlow,growthRate,discountRate,terminalGrowth,forecastYears,netDebt,sharesOutstanding}=a
 if(![freeCashFlow,growthRate,discountRate,terminalGrowth,forecastYears,netDebt,sharesOutstanding].every(finite))return {status:"missing_inputs",explanation:"All DCF inputs must be finite."}
 if(freeCashFlow<=0||sharesOutstanding<=0||!Number.isInteger(forecastYears)||forecastYears<1||forecastYears>20||growthRate<=-100||discountRate<=-100||terminalGrowth<=-100||discountRate<=terminalGrowth)return {status:"invalid_inputs",explanation:"DCF requires positive free cash flow and shares, 1–20 whole forecast years, growth rates above -100%, and a discount rate greater than terminal growth."}
 let pv=0,cf=freeCashFlow
 for(let year=1;year<=forecastYears;year++){cf*=1+growthRate/100;pv+=cf/Math.pow(1+discountRate/100,year)}
 const terminalValue=cf*(1+terminalGrowth/100)/((discountRate-terminalGrowth)/100)
 const pvTerminal=terminalValue/Math.pow(1+discountRate/100,forecastYears)
 const enterpriseValue=pv+pvTerminal,equityValue=enterpriseValue-netDebt,value=equityValue/sharesOutstanding
 if(![pv,terminalValue,enterpriseValue,equityValue,value].every(finite))return {status:"invalid_inputs",explanation:"The supplied DCF assumptions overflow the supported calculation range."}
 return {status:"calculated",value,enterpriseValue,equityValue,terminalValue,presentValueForecast:pv,explanation:"Enterprise value is the present value of forecast free cash flows plus discounted terminal value. Equity value subtracts net debt; per-share value divides by shares outstanding."}
}
export function calculateDividendDiscount(a:{dividendPerShare:number;dividendGrowth:number;costOfEquity:number}):ValuationResult{
 const {dividendPerShare,dividendGrowth,costOfEquity}=a
 if(![dividendPerShare,dividendGrowth,costOfEquity].every(finite))return {status:"missing_inputs",explanation:"Dividend per share, dividend growth and cost of equity are required."}
 if(dividendPerShare<0||dividendGrowth<=-100||costOfEquity<=dividendGrowth)return {status:"invalid_inputs",explanation:"The Gordon growth model requires a non-negative dividend and cost of equity greater than dividend growth."}
 const value=dividendPerShare*(1+dividendGrowth/100)/((costOfEquity-dividendGrowth)/100)
 return finite(value)?{status:"calculated",value,explanation:"Next year's dividend per share divided by the required return less perpetual dividend growth. Use only when stable dividend growth is defensible."}:{status:"invalid_inputs",explanation:"The supplied assumptions do not produce a finite dividend value."}
}
export function calculateRelativeValuation(a:{earningsPerShare:number;bookValuePerShare:number;ebitda:number;evEbitdaMultiple:number;peMultiple:number;pbMultiple:number;netDebt:number;sharesOutstanding:number}):{pe:ValuationResult;pb:ValuationResult;ev:ValuationResult}{
 const model=(inputs:number[],positive:number[],calculate:()=>number,explanation:string):ValuationResult=>{
  if(inputs.some(value=>!finite(value)))return {status:"missing_inputs",explanation:"Enter the required inputs; BizPoint does not infer missing values."}
  if(positive.some(value=>value<=0))return {status:"invalid_inputs",explanation:"The financial base and valuation multiple must be positive."}
  const value=calculate()
  return finite(value)?{status:"calculated",value,explanation}:{status:"invalid_inputs",explanation:"The supplied inputs do not produce a finite valuation."}
 }
 const pe=model([a.earningsPerShare,a.peMultiple],[a.earningsPerShare,a.peMultiple],()=>a.earningsPerShare*a.peMultiple,"EPS multiplied by the assumed P/E multiple.")
 const pb=model([a.bookValuePerShare,a.pbMultiple],[a.bookValuePerShare,a.pbMultiple],()=>a.bookValuePerShare*a.pbMultiple,"Book value per share multiplied by the assumed P/B multiple.")
 const ev=model([a.ebitda,a.evEbitdaMultiple,a.netDebt,a.sharesOutstanding],[a.ebitda,a.evEbitdaMultiple,a.sharesOutstanding],()=>(a.ebitda*a.evEbitdaMultiple-a.netDebt)/a.sharesOutstanding,"EBITDA multiplied by the assumed EV/EBITDA multiple, less net debt, divided by shares outstanding.")
 return {pe,pb,ev}
}
export function marginOfSafety(intrinsicValue:number,currentPrice:number):ValuationResult{
 if(!finite(intrinsicValue)||!finite(currentPrice))return {status:"invalid_inputs",explanation:"Intrinsic value and current price must be finite."}
 if(currentPrice<=0)return {status:"missing_inputs",explanation:"Enter a positive current market price to calculate margin of safety."}
 return {status:"calculated",value:(intrinsicValue/currentPrice-1)*100,explanation:"(Estimated intrinsic value ÷ current market price − 1) × 100. This is a model output, not a recommendation."}
}
