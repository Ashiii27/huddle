-- Huddle: ending a membership is one-way through the API.
--
-- The first policy let people update left_at on their own row in either direction. An UPDATE
-- that reads no columns isn't checked against the SELECT policy, so someone who had been
-- removed could set left_at back to null and rejoin without an invite.
--
-- Now only active rows can be updated, and the result must be an ended row. Coming back goes
-- through redeem_invite(), which runs as the table owner and isn't subject to this policy.

drop policy memberships_update on public.memberships;
create policy memberships_update on public.memberships for update to authenticated
  using (left_at is null and (public.is_owner(group_id) or user_id = auth.uid()))
  with check (left_at is not null and (public.is_owner(group_id) or user_id = auth.uid()));
