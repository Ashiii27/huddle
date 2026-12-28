# ADR 0011: Friends name each other, but nobody can borrow a name

- Status: accepted
- Date: 2026-12-28

## Context

Nicknames and silly titles are what make a group feel like *this* group. In every friend circle others hand them
out. But Huddle also shows names next to money, where a misleading one could send a payment to the wrong person.

## Decision

Defined in `supabase/migrations/20261228040000_group_personality.sql`:

- **Any member can name any member**, and anyone can change or remove what they were given. No approvals.
- **Names belong to the membership, not the profile**, so another group never sees them.
- **A nickname can't match another member's name or nickname.** Otherwise "You pay Dev" could mean someone else.
- **Real names stay visible** on the members list, and UPI payments always carry the real name.
- **Someone who leaves is shown by their real name** in old expenses, which frees their nickname.
- **The banner is the owner's**: name, emoji, colour and a short motto. No uploaded picture until photos exist.

## Consequences

- Two friends could keep renaming each other. In a close group that's a feature.
- Two people who share a real name can both keep it. The check only applies to nicknames.
- A look-alike, such as "Dev" with a dot after it, isn't caught. The UPI app still shows the real payee.
- Owners can now edit only those four columns of a group. Before, they could also change who created it.
