\set ON_ERROR_STOP 1
-- Run as the provisioning role after migrate deploy. runtime_password is
-- provided over stdin by the operator and kept out of the checkout.
BEGIN;
SELECT format(
  'CREATE ROLE riwaq_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD %L',
  :'runtime_password'
)
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'riwaq_runtime') \gexec

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'riwaq_runtime' AND
      (rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolreplication OR rolbypassrls OR NOT rolcanlogin)) THEN
    RAISE EXCEPTION 'Unexpected privilege on riwaq_runtime';
  END IF;
END $$;

SELECT format('GRANT CONNECT ON DATABASE %I TO riwaq_runtime', current_database()) \gexec
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO riwaq_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO riwaq_runtime;
REVOKE ALL ON TABLE public."_prisma_migrations" FROM riwaq_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO riwaq_runtime;
GRANT riwaq_tenant_reader TO riwaq_runtime;

-- Application-authorized writes and global reads still require broad DML on
-- these tables. SET LOCAL ROLE on the scoped reads selects only reader policy.
SELECT format('CREATE POLICY riwaq_runtime_app_guarded ON %I.%I TO riwaq_runtime USING (true) WITH CHECK (true)',
              schemaname, tablename)
FROM pg_policies AS scoped
WHERE scoped.schemaname = 'public' AND scoped.policyname = 'riwaq_tenant_scoped_read'
  AND NOT EXISTS (SELECT FROM pg_policies AS runtime
    WHERE runtime.schemaname = scoped.schemaname AND runtime.tablename = scoped.tablename
      AND runtime.policyname = 'riwaq_runtime_app_guarded') \gexec
COMMIT;
