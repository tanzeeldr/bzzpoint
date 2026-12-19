-- BizPoint Phase 4: secure document evidence and extraction read model.
-- Worker mutations remain server-only; authenticated clients receive owner-scoped reads.

-- Some lookup indexes already exist from Phase 2. IF NOT EXISTS keeps this
-- migration safe against those established definitions.
create index if not exists extraction_jobs_report_created_idx on public.extraction_jobs(report_id, created_at desc);
create index if not exists extraction_pages_job_page_idx on public.extraction_pages(job_id, page_number);
create index if not exists extraction_candidates_job_metric_idx on public.extraction_candidates(job_id, metric_code);
create index if not exists dataset_versions_report_version_idx on public.dataset_versions(report_id, version_number desc);
create index if not exists financial_figures_dataset_metric_idx on public.financial_figures(dataset_version_id, metric_code);

create policy "Read own company reports" on public.company_reports for select to authenticated using (exists (select 1 from public.companies c where c.id=company_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));
create policy "Read own documents" on public.documents for select to authenticated using (uploaded_by=(select public.current_contributor_id()));
create policy "Read own extraction jobs" on public.extraction_jobs for select to authenticated using (exists (select 1 from public.company_reports r join public.companies c on c.id=r.company_id where r.id=report_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));
create policy "Read own extraction pages" on public.extraction_pages for select to authenticated using (exists (select 1 from public.extraction_jobs j join public.company_reports r on r.id=j.report_id join public.companies c on c.id=r.company_id where j.id=job_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));
create policy "Read own extraction candidates" on public.extraction_candidates for select to authenticated using (exists (select 1 from public.extraction_jobs j join public.company_reports r on r.id=j.report_id join public.companies c on c.id=r.company_id where j.id=job_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));
create policy "Read own dataset versions" on public.dataset_versions for select to authenticated using (exists (select 1 from public.company_reports r join public.companies c on c.id=r.company_id where r.id=report_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));
create policy "Read own financial figures" on public.financial_figures for select to authenticated using (exists (select 1 from public.dataset_versions d join public.company_reports r on r.id=d.report_id join public.companies c on c.id=r.company_id where d.id=dataset_version_id and c.owner_contributor_id=(select public.current_contributor_id()) and c.deleted_at is null));

insert into public.metric_definitions(code,name,category,unit_type,description,aliases,sign_convention) values
('revenue','Revenue','income_statement','currency','Revenue from ordinary business activities.',array['Revenue','Net revenue','Sales','Net sales','Turnover'],'positive'),
('cost_of_sales','Cost of Sales','income_statement','currency','Direct costs attributable to revenue.',array['Cost of sales','Cost of revenue','Cost of goods sold'],'positive'),
('gross_profit','Gross Profit','income_statement','currency','Revenue less cost of sales.',array['Gross profit'],'signed'),
('operating_profit','Operating Profit','income_statement','currency','Profit from operations before financing and tax.',array['Operating profit','Profit from operations'],'signed'),
('profit_after_tax','Profit After Tax','income_statement','currency','Profit attributable after income tax.',array['Net profit','Profit after tax','Profit for the year'],'signed'),
('cash_and_equivalents','Cash and Cash Equivalents','balance_sheet','currency','Cash and cash equivalents at reporting date.',array['Cash','Cash and cash equivalents','Cash and bank balances'],'positive'),
('receivables','Trade Receivables','balance_sheet','currency','Trade and other receivables as disclosed.',array['Trade receivables','Trade debts','Accounts receivable'],'positive'),
('inventory','Inventory','balance_sheet','currency','Inventory at reporting date.',array['Inventory','Inventories','Stock in trade'],'positive'),
('current_assets','Current Assets','balance_sheet','currency','Total current assets.',array['Total current assets','Current assets'],'positive'),
('total_assets','Total Assets','balance_sheet','currency','Total assets at reporting date.',array['Total assets'],'positive'),
('current_liabilities','Current Liabilities','balance_sheet','currency','Total current liabilities.',array['Total current liabilities','Current liabilities'],'positive'),
('total_liabilities','Total Liabilities','balance_sheet','currency','Total liabilities at reporting date.',array['Total liabilities'],'positive'),
('total_debt','Total Debt','balance_sheet','currency','Interest-bearing debt and borrowings.',array['Total debt','Total borrowings'],'positive'),
('total_equity','Total Equity','balance_sheet','currency','Total equity at reporting date.',array['Total equity','Shareholders equity'],'positive'),
('operating_cash_flow','Operating Cash Flow','cash_flow','currency','Net cash from operating activities.',array['Net cash from operating activities','Operating cash flow'],'signed'),
('capital_expenditure','Capital Expenditure','cash_flow','currency','Capital expenditure on long-lived assets.',array['Capital expenditure','Purchase of property plant and equipment'],'positive')
on conflict(code) do update set name=excluded.name,description=excluded.description,aliases=excluded.aliases,definition_version=public.metric_definitions.definition_version+1,updated_at=now();

-- No client write policies are created for extraction jobs, pages, candidates or datasets.
