alter table public.calculation_results
  add column if not exists dataset_version_id uuid references public.dataset_versions(id) on delete restrict,
  add column if not exists engine_version text,
  add column if not exists formula_expression text,
  add column if not exists formula_version integer,
  add column if not exists input_snapshot jsonb not null default '{}'::jsonb,
  add column if not exists provenance jsonb not null default '{}'::jsonb,
  add column if not exists source_fingerprint text;
alter table public.calculation_results drop constraint if exists calculation_results_result_status_check;
alter table public.calculation_results add constraint calculation_results_result_status_check
  check (result_status in ('calculated','missing_inputs','invalid_inputs','error','zero_denominator','unusual_base'));
alter table public.calculation_results
  add constraint calculation_results_formula_version_positive check (formula_version is null or formula_version > 0),
  add constraint calculation_results_input_snapshot_object check (jsonb_typeof(input_snapshot) = 'object'),
  add constraint calculation_results_provenance_object check (jsonb_typeof(provenance) = 'object'),
  add constraint calculation_results_fingerprint_format check (source_fingerprint is null or source_fingerprint ~ '^[a-f0-9]{8,64}$');
create index if not exists calculation_results_dataset_period_idx on public.calculation_results(dataset_version_id, period_label, calculation_definition_id);
create index if not exists calculation_results_fingerprint_idx on public.calculation_results(source_fingerprint) where source_fingerprint is not null;
create or replace function public.prevent_calculation_provenance_mutation()
returns trigger language plpgsql set search_path = public as $$
begin
  raise exception 'Calculation provenance is immutable; create a new calculation result instead.';
end;
$$;
drop trigger if exists calculation_results_immutable on public.calculation_results;
create trigger calculation_results_immutable before update or delete on public.calculation_results
for each row execute function public.prevent_calculation_provenance_mutation();
drop trigger if exists calculation_result_inputs_immutable on public.calculation_result_inputs;
create trigger calculation_result_inputs_immutable before update or delete on public.calculation_result_inputs
for each row execute function public.prevent_calculation_provenance_mutation();
drop policy if exists "Read own calculation results" on public.calculation_results;
create policy "Read own calculation results" on public.calculation_results for select to authenticated using (
  exists (select 1 from public.companies c where c.id = company_id and c.owner_contributor_id = (select public.current_contributor_id()) and c.deleted_at is null)
);
drop policy if exists "Read own calculation result inputs" on public.calculation_result_inputs;
create policy "Read own calculation result inputs" on public.calculation_result_inputs for select to authenticated using (
  exists (select 1 from public.calculation_results r join public.companies c on c.id = r.company_id
    where r.id = calculation_result_id and c.owner_contributor_id = (select public.current_contributor_id()) and c.deleted_at is null)
);
-- No client write policies. Only a trusted server-side worker may write normalized results.
