# Supabase setup status

The initial database schema and RLS setup were applied to the institutional Supabase project by its administrator. The source SQL for that initial setup was not present in this repository checkout, so this repository only includes the incremental SQL used to connect the current frontend.

After the initial schema is present, apply `02_frontend_operations.sql` once. See `02_FRONTEND_CONNECT.md` for the Dashboard steps and server key configuration.
