type ExportFigure = { value: number; page?: number; excerpt?: string }
type ExportReport = {
  id: string
  name: string
  year: string
  periodType?: string
  periodStart?: string
  periodEnd?: string
  stage: number
  figures?: Record<string, ExportFigure>
  preview?: boolean
}
type ExportCompany = {
  id: string
  name: string
  symbol: string
  sector: string
  currency: string
  basis: string
  exchange?: string
  figi?: string
  marketData?: {date:string;open:number;high:number;low:number;close:number;volume:number;currency:string;sourceName:string;sourceUrl?:string;importedAt:string}[]
  reports: ExportReport[]
}
type ExportNote = { id: string; title: string; text: string; tags: string; company: string; metric: string; document: string }
type ExportProject = {
  id: string
  name: string
  description: string
  category: string
  tags: string
  companies: string[]
  notes: ExportNote[]
  thesis: Record<string, string>
  valuations?: Record<string, Record<string, number>>
  updated: string
  conclusions?: { id: string; text: string; citations: unknown[] }[]
}
type ExportFormat = "csv" | "json"
export type ProjectExport = { filename: string; mimeType: string; content: string }

function verifiedReports(company: ExportCompany) {
  return company.reports.filter(report =>
    report.stage === 6 && !report.preview && !!report.figures && Object.keys(report.figures).length > 0
  )
}

function csvText(value: unknown): string {
  let text = value == null ? "" : String(value)
  if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g, '""') + '"'
}

function csvNumber(value: unknown): string {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : ""
}

function periodLabel(report: ExportReport): string {
  if (report.periodStart && report.periodEnd) return report.periodStart + " to " + report.periodEnd
  return report.year
}

function safeFilename(value: string): string {
  return value.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "bizpoint-project"
}

export function serializeProjectCsv(project: ExportProject, companies: ExportCompany[]): ProjectExport {
  const rows: unknown[][] = [[
    "Project", "Company", "Symbol", "Sector", "Exchange", "Currency", "Accounting basis",
    "Report", "Reporting period", "Period type", "Metric", "Value", "Source page", "Source excerpt",
  ]]
  for (const company of companies) {
    if (!project.companies.includes(company.id)) continue
    for (const report of verifiedReports(company)) {
      for (const [metric, evidence] of Object.entries(report.figures ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
        rows.push([
          project.name, company.name, company.symbol, company.sector, company.exchange ?? "",
          company.currency, company.basis, report.name, periodLabel(report), report.periodType ?? "",
          metric, evidence.value, evidence.page ?? "", evidence.excerpt ?? "",
        ])
      }
    }
  }
  const content = String.fromCharCode(0xfeff) + rows.map(row => row.map((value, index) =>
    index === 11 || index === 12 ? csvNumber(value) : csvText(value)
  ).join(",")).join("\r\n")
  return { filename: safeFilename(project.name) + "-verified-financials.csv", mimeType: "text/csv;charset=utf-8", content }
}

export function serializeProjectJson(project: ExportProject, companies: ExportCompany[], exportedAt = new Date().toISOString()): ProjectExport {
  const selected = companies.filter(company => project.companies.includes(company.id)).map(company => ({
    id: company.id,
    name: company.name,
    symbol: company.symbol,
    sector: company.sector,
    exchange: company.exchange ?? null,
    currency: company.currency,
    accountingBasis: company.basis,
    marketData: company.marketData ?? [],
    reports: verifiedReports(company).map(report => ({
      id: report.id,
      name: report.name,
      year: report.year,
      periodType: report.periodType ?? null,
      periodStart: report.periodStart ?? null,
      periodEnd: report.periodEnd ?? null,
      figures: Object.fromEntries(Object.entries(report.figures ?? {}).sort(([a], [b]) => a.localeCompare(b))),
    })),
  }))
  const payload = {
    schemaVersion: 1,
    exportedAt,
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      category: project.category,
      tags: project.tags,
      updated: project.updated,
      notes: project.notes,
      thesis: project.thesis,
      conclusions: project.conclusions ?? [],
      valuationAssumptions: project.valuations ?? {},
    },
    companies: selected,
    dataPolicy: {
      included: "Approved, non-preview report datasets only.",
      excluded: "Draft, unapproved, and illustrative preview reports.",
      values: "Financial values retain their original company currency and accounting basis; no FX or accounting normalization is applied.",
    },
  }
  return {
    filename: safeFilename(project.name) + "-research.json",
    mimeType: "application/json;charset=utf-8",
    content: JSON.stringify(payload, null, 2),
  }
}

export function buildProjectExport(project: ExportProject, companies: ExportCompany[], format: ExportFormat, exportedAt?: string): ProjectExport {
  return format === "csv"
    ? serializeProjectCsv(project, companies)
    : serializeProjectJson(project, companies, exportedAt)
}

export function downloadProjectExport(project: ExportProject, companies: ExportCompany[], format: ExportFormat): void {
  const file = buildProjectExport(project, companies, format)
  const blob = new Blob([file.content], { type: file.mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = file.filename
  anchor.style.display = "none"
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
