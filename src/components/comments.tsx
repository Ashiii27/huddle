import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Button, ErrorText, TextField } from '@/components/form';
import { Reactions } from '@/components/reactions';
import { Card } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useGroupData } from '@/hooks/use-group-data';
import {
  addComment,
  deleteComment,
  loadComments,
  MAX_COMMENT_LENGTH,
  toThreads,
  type Comment,
  type CommentTarget,
} from '@/lib/comments';
import type { Person } from '@/lib/people';
import { formatWhen } from '@/lib/plan-times';
import { useSession } from '@/lib/session';

const PLACEHOLDERS = { plan: 'Can we do 8 instead?', expense: 'What was this for?', post: 'Say something about it', photo: 'Say something about it' };

type CommentsProps = CommentTarget & { people: Person[]; nameOf: (userId: string) => string };

/** Short comments on one plan, expense, post or photo, with replies one level deep. Not a chat. */
export function Comments({ kind, id, people, nameOf }: CommentsProps) {
  const { session, group, role } = useSession();
  const load = useCallback(() => loadComments({ kind, id }), [kind, id]);
  const { data: comments, error: loadError, reload } = useGroupData(group?.id, load);
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const me = session?.user.id;
  const threads = toThreads(comments ?? []);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await addComment({ kind, id }, draft.trim(), replyTo?.id ?? null);
      setDraft('');
      setReplyTo(null);
      reload();
    } catch (sendError) {
      setError((sendError as { message?: string }).message ?? 'Could not send your comment.');
    }
    setBusy(false);
  }

  function deleted(comment: Comment) {
    if (replyTo?.id === comment.id) setReplyTo(null);
    reload();
  }

  const row = (comment: Comment, canReply: boolean) => (
    <CommentRow
      key={comment.id}
      comment={comment}
      author={people.find((person) => person.userId === comment.author)}
      nameOf={nameOf}
      onReply={canReply ? () => setReplyTo(comment) : undefined}
      canDelete={role === 'owner' || comment.author === me}
      onDeleted={() => deleted(comment)}
      onReacted={reload}
    />
  );

  return (
    <Card title="Comments">
      <ErrorText>{loadError}</ErrorText>
      {threads.map((thread) => (
        <View key={thread.id} style={styles.thread}>
          {row(thread, true)}
          {thread.replies.length > 0 ? <View style={styles.replies}>{thread.replies.map((reply) => row(reply, false))}</View> : null}
        </View>
      ))}
      {replyTo ? (
        <View style={styles.actions}>
          <ThemedText type="small" themeColor="textSecondary">
            Replying to {nameOf(replyTo.author)}
          </ThemedText>
          <TextAction title="Cancel" onPress={() => setReplyTo(null)} />
        </View>
      ) : null}
      <TextField
        label={replyTo ? 'Your reply' : 'Add a comment'}
        value={draft}
        onChangeText={setDraft}
        placeholder={PLACEHOLDERS[kind]}
        maxLength={MAX_COMMENT_LENGTH}
        multiline
      />
      <ErrorText>{error}</ErrorText>
      {draft.trim() !== '' ? <Button title="Send" variant="secondary" onPress={send} busy={busy} /> : null}
    </Card>
  );
}

type CommentRowProps = {
  comment: Comment;
  author: Person | undefined;
  nameOf: (userId: string) => string;
  onReply?: () => void;
  canDelete: boolean;
  onDeleted: () => void;
  onReacted: () => void;
};

function CommentRow({ comment, author, nameOf, onReply, canDelete, onDeleted, onReacted }: CommentRowProps) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (comment.body === null) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        Comment deleted
      </ThemedText>
    );
  }

  async function remove() {
    if (!confirming) return setConfirming(true);
    setError(null);
    try {
      await deleteComment(comment.id);
      onDeleted();
    } catch (deleteError) {
      setError((deleteError as { message?: string }).message ?? 'Could not delete the comment.');
    }
  }

  return (
    <View>
      <View style={styles.author}>
        <Avatar person={author} size={24} />
        <ThemedText type="small" themeColor="textSecondary">
          {nameOf(comment.author)} · {formatWhen(comment.createdAt)}
        </ThemedText>
      </View>
      <ThemedText>{comment.body}</ThemedText>
      <Reactions kind="comment" id={comment.id} reactions={comment.reactions} nameOf={nameOf} onChanged={onReacted} />
      <View style={styles.actions}>
        {onReply ? <TextAction title="Reply" onPress={onReply} /> : null}
        {canDelete ? <TextAction title={confirming ? 'Tap again to delete' : 'Delete'} onPress={remove} /> : null}
      </View>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

function TextAction({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={Spacing.two} style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  thread: { gap: Spacing.two },
  replies: { gap: Spacing.two, paddingLeft: Spacing.four },
  author: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  textAction: { minHeight: 32, justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
