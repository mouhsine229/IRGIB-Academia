# Supabase setup status

The initial database schema and RLS setup were applied to the institutional Supabase project by its administrator. The source SQL for that initial setup was not present in this repository checkout, so this repository only includes the incremental SQL used to connect the current frontend.

After the initial schema is present, apply `02_frontend_operations.sql` once. Then apply `03_service_role_reads.sql` so the private server routes can read the registry and profile tables. The latter grants only `SELECT` to `service_role`; it does not disable RLS. See the accompanying step-by-step guides.
