CREATE TRIGGER content_serialization BEFORE INSERT OR UPDATE OR DELETE ON "ModuleEnrollment" FOR EACH ROW EXECUTE FUNCTION riwaq_lock_content_tenant();
