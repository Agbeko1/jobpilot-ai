#!/usr/bin/env bash
# Runs the migrations and database tests on a throwaway local Postgres database,
# twice: with no default table grants (strict) and with Supabase's legacy
# default grants (permissive). Usage: PGHOST=... PGPORT=... PGUSER=... tests/db/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${TEST_DB:-jobpilot_test}
for mode in strict permissive; do
  echo "=== $mode grants"
  P="psql -X -v ON_ERROR_STOP=1 -q"
  extra=()
  [ "$mode" = permissive ] && extra=(-v default_grants=1)
  $P -d postgres -c "drop database if exists $DB" -c "create database $DB" 2>/dev/null
  $P -d "$DB" "${extra[@]}" -f tests/db/00_supabase_stub.sql
  for f in supabase/migrations/*.sql; do $P -d "$DB" -f "$f"; done
  out=$($P -d "$DB" -f tests/db/10_rls_and_ledger_test.sql 2>&1 || true)
  echo "$out" | grep -E 'PASS|FAIL|ERROR|ALL DATABASE' | sed 's/^.*NOTICE:  //' > /tmp/jp_test_$mode.txt
  echo "passed: $(grep -c '^PASS' /tmp/jp_test_$mode.txt)"
  grep -E 'FAIL|ERROR' /tmp/jp_test_$mode.txt || true
  grep -q 'ALL DATABASE TESTS PASSED' /tmp/jp_test_$mode.txt || { echo "$mode run did not finish"; exit 1; }
done
psql -X -q -d postgres -c "drop database if exists $DB"
echo "Both runs passed."
