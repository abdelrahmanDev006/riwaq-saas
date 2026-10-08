-- Additive rollout: do not bless existing privileged credentials.
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "RefreshToken" ADD COLUMN "sessionVersion" INTEGER,
  ADD COLUMN "adminFactorVersion" INTEGER;

-- Enforce context revocation for every writer, including direct owner maintenance.
CREATE FUNCTION riwaq_session_context_changed() RETURNS trigger AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role OR NEW."tenantId" IS DISTINCT FROM OLD."tenantId" THEN
    NEW."sessionVersion" := OLD."sessionVersion" + 1;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER riwaq_session_context_changed BEFORE UPDATE ON "User"
FOR EACH ROW EXECUTE FUNCTION riwaq_session_context_changed();
