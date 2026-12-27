-- Huddle: let people save a UPI ID.
--
-- The first version of this check used {2,256}. Postgres allows at most 255 repeats and only
-- finds out when it runs the pattern, so saving any UPI ID failed.

alter table public.profiles drop constraint profiles_upi_id_check;
alter table public.profiles add constraint profiles_upi_id_check
  check (upi_id is null or upi_id ~ '^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9.-]{1,64}$');
