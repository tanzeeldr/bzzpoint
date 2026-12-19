import test from "node:test"
import assert from "node:assert/strict"
import {parseMarketDataCsv,marketSummary,latestMarketBar} from "../src/market-data.ts"
const csv="date,open,high,low,close,volume\n2026-01-01,10,12,9,11,100\n2026-01-02,11,13,10,12,150"
test("market CSV parses valid OHLCV rows",()=>{const r=parseMarketDataCsv(csv);assert.equal(r.errors.length,0);assert.equal(r.records.length,2);assert.equal(r.records[1].close,12)})
test("market CSV rejects missing headers, invalid dates and invalid OHLC relationships",()=>{assert.ok(parseMarketDataCsv("date,close\n2026-01-01,10").errors.length);assert.ok(parseMarketDataCsv("date,open,high,low,close,volume\n2026-02-30,1,2,0,1,5").errors.length);assert.ok(parseMarketDataCsv("date,open,high,low,close,volume\n2026-01-01,10,9,8,10,5").errors.length)})
test("market CSV rejects duplicate dates and oversized files",()=>{assert.ok(parseMarketDataCsv(csv+"\n2026-01-01,10,12,9,11,100").errors.some(e=>e.includes("duplicate")));assert.ok(parseMarketDataCsv("x".repeat(5*1024*1024+1)).errors.length)})
test("market summary reports latest bar, daily change and calendar-year high/low",()=>{const records=parseMarketDataCsv(csv).records.map((r,i)=>({...r,currency:"PKR",sourceName:"Vendor",importedAt:"2026-01-03T00:00:00.000Z"}));const s=marketSummary(records);assert.equal(latestMarketBar(records).date,"2026-01-02");assert.equal(s.latest.close,12);assert.equal(s.changePercent,100/11);assert.equal(s.yearHigh,13);assert.equal(s.yearLow,9)})
