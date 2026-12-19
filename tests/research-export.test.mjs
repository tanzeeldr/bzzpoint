import test from "node:test"
import assert from "node:assert/strict"
import { buildProjectExport, serializeProjectCsv, serializeProjectJson } from "../src/research-export.ts"

const project = {
  id: "project-1", name: "PSX Research / Cement", description: "Company research",
  category: "Industry Analysis", tags: "PSX", companies: ["company-1"], notes: [],
  thesis: { "Investment Overview": "Long-term thesis" }, updated: "2026-12-20T00:00:00.000Z",
}
const company = {
  id: "company-1", name: "Example Cement", symbol: "EXC", sector: "Cement",
  currency: "PKR", basis: "Consolidated", marketData: [{date:"2025-12-31",open:10,high:12,low:9,close:11,volume:100,currency:"PKR",sourceName:"Licensed Vendor",importedAt:"2026-01-01T00:00:00.000Z"}], reports: [
    { id: "approved", name: "FY2025.pdf", year: "2025", periodType: "annual", periodStart: "2025-01-01", periodEnd: "2025-12-31", stage: 6, figures: { Revenue: { value: 1200, page: 18, excerpt: "Revenue 1,200" }, "Net Profit": { value: 120, page: 21 } } },
    { id: "draft", name: "FY2024.pdf", year: "2024", stage: 4, figures: { Revenue: { value: 1000 } } },
    { id: "preview", name: "Illustrative.pdf", year: "2023", stage: 6, preview: true, figures: { Revenue: { value: 900 } } },
  ],
}

test("CSV exports only approved non-preview financial figures with provenance", () => {
  const file = serializeProjectCsv(project, [company])
  assert.equal(file.mimeType, "text/csv;charset=utf-8")
  assert.match(file.filename, /^psx-research-cement-verified-financials\.csv$/)
  assert.equal(file.content.charCodeAt(0), 0xfeff)
  assert.ok(file.content.includes("\r\n"))
  assert.match(file.content, /Example Cement/)
  assert.match(file.content, /Revenue/)
  assert.match(file.content, /2025-01-01 to 2025-12-31/)
  assert.match(file.content, /"Revenue",1200,18/)
  assert.doesNotMatch(file.content, /FY2024|Illustrative|900|1000/)
})

test("CSV text cells are escaped and protected from spreadsheet formula injection", () => {
  const risky = { ...company, name: ' \t=HYPERLINK("https://bad.example","open")', reports: [company.reports[0]] }
  const file = serializeProjectCsv(project, [risky])
  assert.ok(file.content.includes("\"' \t=HYPERLINK(\"\"https://bad.example\"\",\"\"open\"\")\""))
})

test("CSV keeps financial negatives numeric and not formula-prefixed", () => {
  const loss = { ...company, reports: [{ ...company.reports[0], figures: { "Net Loss": { value: -42 } } }] }
  const file = serializeProjectCsv(project, [loss])
  assert.match(file.content, /"Net Loss",-42,/)
})

test("JSON export retains project research and only verified company datasets", () => {
  const file = serializeProjectJson(project, [company], "2026-12-20T00:00:00.000Z")
  const data = JSON.parse(file.content)
  assert.equal(data.schemaVersion, 1)
  assert.equal(data.exportedAt, "2026-12-20T00:00:00.000Z")
  assert.equal(data.project.thesis["Investment Overview"], "Long-term thesis")
  assert.equal(data.companies[0].reports.length, 1)
  assert.equal(data.companies[0].reports[0].figures.Revenue.page, 18)
  assert.equal(data.companies[0].marketData[0].sourceName, "Licensed Vendor")
  assert.match(data.dataPolicy.excluded, /illustrative preview/)
})

test("exports omit companies outside the selected project", () => {
  const other = { ...company, id: "other-company" }
  const csv = serializeProjectCsv(project, [other])
  const json = serializeProjectJson(project, [other], "2026-12-20T00:00:00.000Z")
  assert.doesNotMatch(csv.content, /Example Cement/)
  assert.equal(JSON.parse(json.content).companies.length, 0)
})

test("export builder selects the requested format deterministically", () => {
  const json = buildProjectExport(project, [company], "json", "2026-12-20T00:00:00.000Z")
  const csv = buildProjectExport(project, [company], "csv")
  assert.equal(JSON.parse(json.content).exportedAt, "2026-12-20T00:00:00.000Z")
  assert.match(csv.filename, /\.csv$/)
})
