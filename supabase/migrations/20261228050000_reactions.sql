-- Huddle: emoji reactions on posts, comments and statuses. See docs/adr/0012-reactions.md.

create table public.reactions (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  post_id     uuid,
  comment_id  uuid,
  status_id   uuid,
  user_id     uuid not null references auth.users (id) on delete cascade,
  emoji       text not null check (emoji in ('❤️', '😂', '🔥', '👍', '😮', '😢')),
  constraint reactions_one_target check (num_nonnulls(post_id, comment_id, status_id) = 1),
  -- One reaction each. Empty columns never clash, so only the one that's filled in counts.
  unique (post_id, user_id),
  unique (comment_id, user_id),
  unique (status_id, user_id),
  -- group_id is repeated for RLS; the foreign keys keep it equal to the thing's.
  foreign key (post_id, group_id) references public.posts (id, group_id) on delete cascade,
  foreign key (comment_id, group_id) references public.comments (id, group_id) on delete cascade,
  foreign key (status_id, group_id) references public.statuses (id, group_id) on delete cascade
);

alter table public.reactions enable row level security;
-- The subquery obeys the policy on statuses, so reactions disappear when their status expires.
create policy reactions_select on public.reactions for select to authenticated
  using (public.is_member(group_id) and (status_id is null or exists (select 1 from public.statuses s where s.id = status_id)));
revoke all on public.reactions from anon, authenticated;
grant select on public.reactions to authenticated;

-- ---------------------------------------------------------------------------
-- react: a new emoji replaces your old one. No emoji takes it back.
-- ---------------------------------------------------------------------------

create or replace function public.react(
  icon text, on_post uuid default null, on_comment uuid default null, on_status uuid default null)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  gid uuid;
begin
  if num_nonnulls(on_post, on_comment, on_status) <> 1 then
    raise exception 'react to one post, comment or status' using errcode = '22023';
  end if;

  if on_post is not null then
    select p.group_id into gid from public.posts p where p.id = on_post;
  elsif on_comment is not null then
    select c.group_id into gid from public.comments c where c.id = on_comment and c.deleted_at is null;
  else
    select s.group_id into gid from public.statuses s where s.id = on_status and s.ends_at > now();
  end if;
  -- Same answer for "doesn't exist" and "not your group", so ids can't be probed.
  if gid is null or not public.is_member(gid) then
    raise exception 'there is nothing here to react to' using errcode = 'P0002';
  end if;

  -- Locking your membership makes two taps at the same moment take turns.
  perform 1 from public.memberships m where m.group_id = gid and m.user_id = auth.uid() for update;
  delete from public.reactions r
  where r.user_id = auth.uid()
    and (r.post_id = on_post or r.comment_id = on_comment or r.status_id = on_status);
  if icon is not null then
    insert into public.reactions (group_id, post_id, comment_id, status_id, user_id, emoji)
    values (gid, on_post, on_comment, on_status, auth.uid(), icon);
  end if;
end;
$$;
revoke all on function public.react(text, uuid, uuid, uuid) from public, anon;
grant execute on function public.react(text, uuid, uuid, uuid) to authenticated;
