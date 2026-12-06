-- Disable PostgreSQL JIT compilation for the application's role (P46).
-- Recursive lineage CTEs get very high row estimates (e.g. 230k estimated vs ~950 actual), which
-- pushes their cost over jit_above_cost: JIT then spends ~370 ms compiling a query that runs in
-- ~15 ms (measured on Postgres 16, 2,000-lot DAG). HerbProof only runs short transactional queries,
-- where JIT never pays off. ALTER ROLE ... SET on one's own role needs no superuser (works on Neon).
-- Takes effect for new connections. The least-privilege app role (P95) must get the same setting.
ALTER ROLE CURRENT_USER SET jit = off;
