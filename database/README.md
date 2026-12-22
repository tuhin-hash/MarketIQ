# MarketIQ Database Directory

- `init_local_pg.ps1` — PowerShell helper that initializes and manages an isolated local PostgreSQL 14 cluster in `../.pgdata` on port `5435` (gitignored), reading credentials from `../.env`.
- `schema.sql` — Reference SQL DDL mirroring Alembic migration `0001_initial_schema`.

For migrations, always use Alembic from `backend/`:

```bash
alembic upgrade head
python -m app.seed.seed_data
```
