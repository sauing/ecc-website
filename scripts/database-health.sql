-- Read-only database diagnostic for an authorized monitoring session.
-- Keep the output private. No user records, raw query text, or credentials.
begin read only;
set local statement_timeout = '5s';

select now() as sampled_at,
       current_setting('max_connections')::int as max_connections,
       count(*) filter (where backend_type='client backend') as client_connections,
       count(*) filter (where backend_type='client backend' and state='active') as active_connections,
       count(*) filter (where wait_event_type='Lock') as lock_waiters,
       count(*) filter (where state='idle in transaction') as idle_in_transaction
from pg_stat_activity;

select stats_reset, deadlocks, xact_commit, xact_rollback,
       round(100.0*blks_hit/nullif(blks_hit+blks_read,0),2) as cache_hit_pct,
       temp_files, temp_bytes
from pg_stat_database where datname=current_database();

select relname, n_live_tup, n_dead_tup, seq_scan, idx_scan, seq_tup_read,
       n_tup_upd, n_tup_hot_upd, last_autovacuum, last_autoanalyze
from pg_stat_user_tables
where schemaname='public' and relname like 'ecc_web_%'
order by seq_tup_read desc;

-- pg_stat_statements is the managed query statistics extension. If it is
-- unavailable, use the authorized platform Query Performance dashboard.
-- Never copy raw query text or results into a public issue or PR.
select sum(calls)::bigint as calls, round(sum(total_exec_time)::numeric,1) as total_exec_ms,
       round((sum(total_exec_time)/nullif(sum(calls),0))::numeric,3) as mean_exec_ms,
       round(max(max_exec_time)::numeric,1) as max_exec_ms
from extensions.pg_stat_statements
where dbid=(select oid from pg_database where datname=current_database())
  and query ilike '%ecc_web_%'
  and query not ilike '%pg_stat_statements%';

select tablename, indexname, indexdef from pg_indexes
where schemaname='public' and tablename like 'ecc_web_%'
order by tablename,indexname;

select to_regclass('public.ecc_web_programmes') is not null as catalogue_table_present;
commit;
