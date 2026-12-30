# Supabase setup status

The initial database schema and RLS setup were applied to the institutional Supabase project by its administrator. The source SQL for that initial setup was not present in this repository checkout, so this repository only includes the incremental SQL used to connect the current frontend.

After the initial schema is present, apply `02_frontend_operations.sql` once, then `03_service_role_reads.sql`. The latter grants only `SELECT` to `service_role`; it does not disable RLS. Apply `04_teacher_activation.sql` to enable one-time teacher account activation. Apply `05_realtime.sql` to enable RLS-filtered change events for the connected screens. See `04_TEACHER_ACTIVATION.md` for the teacher activation workflow.

The frontend extension in `11_feedback_rubric_discussions.sql` is additive and should be applied after the existing frontend policies (including `10_course_admin_write_policies.sql`) on a staging project first. It adds rubric and feedback storage, transcript/chapter metadata, RLS-protected course discussions with Realtime, and a metadata-only audit trail for sensitive writes. It does not drop or reset existing data and never disables RLS. Review the target project and take a backup before applying it. Do not apply this migration to production until a staging run and its RLS checks pass.

Students may explicitly cache a course support file in the current browser. The cache is partitioned by authenticated profile and cleared on sign-out. It is browser-local and is not a replacement for server-side course access checks; only course supports can be cached, not submissions or profile files.
