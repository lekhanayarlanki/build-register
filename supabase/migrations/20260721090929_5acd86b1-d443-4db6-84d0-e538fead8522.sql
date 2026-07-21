CREATE SCHEMA IF NOT EXISTS app_private;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA app_private TO authenticated;

CREATE OR REPLACE FUNCTION app_private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION app_private.is_approved(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = _user_id
      AND status = 'approved'
  )
$$;

REVOKE ALL ON FUNCTION app_private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app_private.is_approved(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION app_private.is_approved(uuid) TO authenticated;

DROP POLICY IF EXISTS "attendance own" ON public.attendance;
CREATE POLICY "attendance own"
ON public.attendance
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "expenses own" ON public.expenses;
CREATE POLICY "expenses own"
ON public.expenses
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "measurements own" ON public.measurements;
CREATE POLICY "measurements own"
ON public.measurements
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "owner_payments own" ON public.owner_payments;
CREATE POLICY "owner_payments own"
ON public.owner_payments
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "progress_photos own" ON public.progress_photos;
CREATE POLICY "progress_photos own"
ON public.progress_photos
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "quotations own" ON public.quotations;
CREATE POLICY "quotations own"
ON public.quotations
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "sites own" ON public.sites;
CREATE POLICY "sites own"
ON public.sites
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "worker_payments own" ON public.worker_payments;
CREATE POLICY "worker_payments own"
ON public.worker_payments
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "workers own" ON public.workers;
CREATE POLICY "workers own"
ON public.workers
FOR ALL
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "own profile read" ON public.profiles;
CREATE POLICY "own profile read"
ON public.profiles
FOR SELECT
TO authenticated
USING ((auth.uid() = id) OR app_private.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "own profile update" ON public.profiles;
CREATE POLICY "own profile update"
ON public.profiles
FOR UPDATE
TO authenticated
USING ((auth.uid() = id) OR app_private.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "admin delete profile" ON public.profiles;
CREATE POLICY "admin delete profile"
ON public.profiles
FOR DELETE
TO authenticated
USING (app_private.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "read own roles" ON public.user_roles;
CREATE POLICY "read own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING ((user_id = auth.uid()) OR app_private.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "admin manage roles" ON public.user_roles;
CREATE POLICY "admin manage roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (app_private.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (app_private.has_role(auth.uid(), 'admin'::public.app_role));

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_approved(uuid) FROM PUBLIC, anon, authenticated;