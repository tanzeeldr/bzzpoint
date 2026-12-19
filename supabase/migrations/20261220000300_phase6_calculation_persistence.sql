-- Phase 6 normalized calculation persistence.
-- Run after 20261220000200_phase6_calculation_provenance.sql.
create unique index if not exists calculation_results_dataset_definition_period_uidx
  on public.calculation_results(dataset_version_id, calculation_definition_id, calculation_version, period_label);

insert into public.calculation_definitions(code,name,formula_expression,definition_version,description,is_active)
values
('current_ratio','Current Ratio','Current assets / current liabilities',2,'Short-term asset coverage.',true),
('quick_ratio','Quick Ratio','(Current assets - inventory) / current liabilities',2,'Short-term coverage excluding inventory.',true),
('cash_ratio','Cash Ratio','Cash and equivalents / current liabilities',2,'Immediate cash coverage.',true),
('gross_margin','Gross Profit Margin','Gross profit / revenue * 100',2,'Gross profitability.',true),
('operating_margin','Operating Profit Margin','Operating profit / revenue * 100',2,'Operating profitability.',true),
('net_margin','Net Profit Margin','Profit after tax / revenue * 100',2,'Net profitability.',true),
('roe','Return on Equity','Profit after tax / closing equity * 100',2,'Uses closing equity; average-balance method preferred when available.',true),
('roa','Return on Assets','Profit after tax / closing assets * 100',2,'Uses closing assets; average-balance method preferred when available.',true),
('roic','Return on Invested Capital','NOPAT / (debt + equity - cash) * 100',2,'Requires separately disclosed after-tax operating profit.',true),
('debt_equity','Debt-to-Equity','Debt / equity',2,'Financial debt relative to equity.',true),
('debt_ratio','Debt Ratio','Total liabilities / total assets * 100',2,'Share of assets funded by liabilities.',true),
('interest_coverage','Interest Coverage','Operating profit / interest expense',2,'Operating profit relative to financing cost.',true),
('asset_turnover','Asset Turnover','Revenue / closing total assets',2,'Revenue generated per unit of closing assets.',true),
('inventory_turnover','Inventory Turnover','Cost of sales / closing inventory',2,'Cost of sales relative to closing inventory.',true),
('receivables_turnover','Receivables Turnover','Revenue / closing receivables',2,'Revenue proxy when credit sales are not disclosed.',true),
('ocf_ratio','Operating Cash Flow Ratio','Operating cash flow / current liabilities',2,'Cash flow relative to current liabilities.',true),
('free_cash_flow','Free Cash Flow','Operating cash flow - absolute capital expenditure',2,'Operating cash remaining after capital expenditure.',true)
on conflict(code) do update set name=excluded.name,formula_expression=excluded.formula_expression,
 definition_version=excluded.definition_version,description=excluded.description,is_active=excluded.is_active;

insert into public.metric_definitions(code,name,category,unit_type,description,aliases,sign_convention)
values
('interest_expense','Interest Expense','income_statement','currency','Finance costs and interest expense.',array['Finance costs','Interest expense','Borrowing costs'],'positive'),
('after_tax_operating_profit','After-tax Operating Profit','income_statement','currency','Operating profit after tax (NOPAT), only where separately supported.',array['NOPAT','After-tax operating profit'],'signed')
on conflict(code) do nothing;

create or replace function public.persist_calculation_result(p_result jsonb,p_inputs jsonb)
returns table(result_id uuid,already_exists boolean)
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
 if jsonb_typeof(p_result) <> 'object' or jsonb_typeof(p_inputs) <> 'array' then
  raise exception 'Invalid calculation persistence payload.';
 end if;
 insert into public.calculation_results(
  company_id,calculation_definition_id,calculation_version,period_label,value,result_status,
  dataset_version_id,engine_version,formula_expression,formula_version,input_snapshot,provenance,source_fingerprint
 ) values (
  (p_result->>'company_id')::uuid,(p_result->>'calculation_definition_id')::uuid,
  (p_result->>'calculation_version')::integer,p_result->>'period_label',
  nullif(p_result->>'value','null')::numeric,p_result->>'result_status',
  (p_result->>'dataset_version_id')::uuid,p_result->>'engine_version',p_result->>'formula_expression',
  (p_result->>'formula_version')::integer,coalesce(p_result->'input_snapshot','{}'::jsonb),
  coalesce(p_result->'provenance','{}'::jsonb),p_result->>'source_fingerprint'
 ) on conflict(dataset_version_id,calculation_definition_id,calculation_version,period_label) do nothing
 returning id into v_id;
 if v_id is null then
  select id into v_id from public.calculation_results
  where dataset_version_id=(p_result->>'dataset_version_id')::uuid
   and calculation_definition_id=(p_result->>'calculation_definition_id')::uuid
   and calculation_version=(p_result->>'calculation_version')::integer
   and period_label=p_result->>'period_label';
  return query select v_id,true; return;
 end if;
 insert into public.calculation_result_inputs(calculation_result_id,financial_figure_id,input_code,input_value_snapshot)
 select v_id,(item->>'financial_figure_id')::uuid,item->>'input_code',(item->>'input_value_snapshot')::numeric
 from jsonb_array_elements(p_inputs) item;
 return query select v_id,false;
end;
$$;
revoke all on function public.persist_calculation_result(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.persist_calculation_result(jsonb,jsonb) to service_role;
