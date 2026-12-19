import test from "node:test"
import assert from "node:assert/strict"
import { normalizeOpenFigiTicker } from "../src/openfigi.ts"

test("OpenFIGI ticker normalization trims and uppercases",()=>{
 assert.equal(normalizeOpenFigiTicker("  psx  "),"PSX")
 assert.equal(normalizeOpenFigiTicker("brk.b"),"BRK.B")
})
test("OpenFIGI ticker validation rejects empty and unsafe input",()=>{
 for(const value of ["","   ","A".repeat(25),"ABC/../../x","<script>"])assert.throws(()=>normalizeOpenFigiTicker(value))
})
