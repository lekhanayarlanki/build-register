GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_approved(uuid) TO authenticated;

REVOKE SELECT, INSERT, UPDATE, DELETE ON public.attendance FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.expenses FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.measurements FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.owner_payments FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.profiles FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.progress_photos FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.quotations FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.sites FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.user_roles FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.worker_payments FROM anon;
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.workers FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.measurements TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.owner_payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.progress_photos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sites TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.worker_payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workers TO authenticated;

GRANT ALL ON public.attendance TO service_role;
GRANT ALL ON public.expenses TO service_role;
GRANT ALL ON public.measurements TO service_role;
GRANT ALL ON public.owner_payments TO service_role;
GRANT ALL ON public.profiles TO service_role;
GRANT ALL ON public.progress_photos TO service_role;
GRANT ALL ON public.quotations TO service_role;
GRANT ALL ON public.sites TO service_role;
GRANT ALL ON public.user_roles TO service_role;
GRANT ALL ON public.worker_payments TO service_role;
GRANT ALL ON public.workers TO service_role;