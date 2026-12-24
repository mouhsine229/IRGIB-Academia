# Supabase setup status

The initial database schema and RLS setup were applied to the institutional Supabase project by its administrator. The source SQL for that initial setup was not present in this repository checkout, so this repository only includes the incremental SQL used to connect the current frontend.

After the initial schema is present, apply `02_frontend_operations.sql` once, then `03_service_role_reads.sql`. The latter grants only `SELECT` to `service_role`; it does not disable RLS. Apply `04_teacher_activation.sql` to enable one-time teacher account activation. Apply `05_realtime.sql` to enable RLS-filtered change events for the connected screens. See `04_TEACHER_ACTIVATION.md` for the teacher activation workflow.

For password recovery, open **Authentication → URL Configuration** in the Supabase Dashboard. Set the Site URL to `https://irgib-academia.vercel.app` and add `https://irgib-academia.vercel.app/mot-de-passe` to the redirect URL allow list. Keep the existing local development URL there if local testing is needed.
