import { loadAvatars, type Picture } from '@/lib/avatars';
import { supabase } from '@/lib/supabase';

/**
 * Everyone who is or was in the group, so old expenses still show a name. `name` is what the app
 * shows: the nickname if there is one. `realName` is for anything outside it, like a UPI payment.
 */
export type Person = {
  userId: string;
  name: string;
  realName: string;
  title: string | null;
  role: 'owner' | 'member';
  upiId: string | null;
  /** Null shows their initial instead. */
  avatar: Picture | null;
  active: boolean;
};

/** The same limits the database enforces. */
export const MAX_NICKNAME = 30;
export const MAX_TITLE = 40;
export const MAX_GROUP_NAME = 60;
export const MAX_MOTTO = 80;

/** "Dev", "Dev and Asha", or "Dev, Asha and Ravi". */
export function listNames(names: string[]): string {
  return names.length < 2 ? (names[0] ?? 'someone') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

type MemberRow = { user_id: string; role: 'owner' | 'member'; left_at: string | null; nickname: string | null; title: string | null };
type ProfileRow = { id: string; name: string; upi_id: string | null; avatar_url?: string | null };

/** Joins members to their profiles, and picks the name to show. */
export function toPeople(rows: MemberRow[], profiles: ProfileRow[], pictures = new Map<string, Picture>()): Person[] {
  const byId = new Map(profiles.map((profile) => [profile.id, profile]));
  return rows.map((row) => {
    const profile = byId.get(row.user_id);
    const realName = profile?.name ?? 'New member';
    const active = row.left_at === null;
    return {
      userId: row.user_id,
      // Someone who left keeps their real name only: their nickname may be someone else's by now.
      name: (active ? row.nickname : null) ?? realName,
      realName,
      title: active ? row.title : null,
      role: row.role,
      upiId: profile?.upi_id ?? null,
      avatar: (active && profile?.avatar_url && pictures.get(profile.avatar_url)) || null,
      active,
    };
  });
}

export async function loadPeople(groupId: string): Promise<Person[]> {
  const { data: rows, error } = await supabase
    .from('memberships')
    .select('user_id, role, left_at, nickname, title')
    .eq('group_id', groupId)
    .order('joined_at');
  if (error) throw error;

  const ids = rows.map((row) => row.user_id as string);
  const { data: profiles, error: profilesError } = await supabase.from('profiles').select('id, name, upi_id, avatar_url').in('id', ids);
  if (profilesError) throw profilesError;
  const paths = (profiles as ProfileRow[]).flatMap((profile) => profile.avatar_url ?? []);
  return toPeople(rows as MemberRow[], profiles, await loadAvatars(paths));
}

/** Gives someone a nickname and title. Blank removes them. */
export async function nameMember(groupId: string, userId: string, nickname: string, title: string): Promise<void> {
  const { error } = await supabase.rpc('name_member', { gid: groupId, who: userId, nick: nickname, fun_title: title });
  if (error) throw error;
}

export type GroupLook = { name: string; emoji: string; color: string; motto: string | null };

/** Only the owner can. For anyone else the database changes nothing, which `single` turns into an error. */
export async function saveGroupLook(groupId: string, look: GroupLook): Promise<void> {
  const { error } = await supabase
    .from('groups')
    .update({ name: look.name.trim(), emoji: look.emoji, color: look.color, motto: look.motto?.trim() || null })
    .eq('id', groupId)
    .select('id')
    .single();
  if (error) throw error;
}
