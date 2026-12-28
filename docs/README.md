# Huddle documentation

| Document | Read it when you want to know... |
| --- | --- |
| [STATUS.md](STATUS.md) | What works today, what's left open, and what's next |
| [REDESIGN.md](REDESIGN.md) | How far the redesign has got, what's next, and the rules it follows |
| [guide/](guide/README.md) | How the app was planned and built from scratch, chapter by chapter, with every file and function explained |
| [ROADMAP.md](ROADMAP.md) | What gets built next, in what order, and what's left out on purpose |
| [SETUP.md](SETUP.md) | How to set the whole stack up from scratch: local app, Supabase, GitHub Pages, Google sign-in, SMTP, plus troubleshooting |
| [CONFIGURATION.md](CONFIGURATION.md) | What every live dashboard (GitHub, Supabase, Google Cloud, Brevo) is set to right now, without secrets |
| [BUILD_LOG.md](BUILD_LOG.md) | The history: each stage of work, the decisions and why, every issue hit and how it was fixed |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How the pieces fit: diagram, sign-in flows, data model, repo layout |
| [SECURITY.md](SECURITY.md) | The threat model, RLS, invite design, auth, secrets, and the tests that prove it |
| [adr/](adr/) | Decision records for choices that are expensive to reverse |

Decision records so far:

- [ADR 0001](adr/0001-expo-over-pwa.md): React Native + Expo instead of a PWA
- [ADR 0002](adr/0002-invites-as-database-functions.md): invites as database functions, not an Edge Function
- [ADR 0003](adr/0003-sign-in-methods.md): passwordless email plus Google sign-in, with explicit redirects
- [ADR 0004](adr/0004-expense-ledger.md): expenses as a ledger in whole paise
- [ADR 0005](adr/0005-settlements.md): payments are recorded by the people in them, and can be undone
- [ADR 0006](adr/0006-hangout-plans.md): plans offer options, members tick what works, one person confirms
- [ADR 0007](adr/0007-comments-and-nudges.md): comments hang off a plan or an expense, and nudges are limited by the database
- [ADR 0008](adr/0008-one-status-that-expires.md): one status per person, which expires and leaves no history
- [ADR 0009](adr/0009-quick-polls.md): polls are one question, one vote each, and always close
- [ADR 0010](adr/0010-spaces.md): spaces are boards with posts, not channels with chat
- [ADR 0011](adr/0011-group-personality.md): friends name each other, but nobody can borrow a name
- [ADR 0012](adr/0012-reactions.md): one reaction each, from six emoji
- [ADR 0013](adr/0013-photos-that-disappear.md): photos disappear after 24 hours, and their files really go
- [ADR 0014](adr/0014-memory-wall.md): you keep your own photos, and plans keep theirs
- [ADR 0015](adr/0015-demo-in-memory.md): the demo runs on the visitor's device
- [ADR 0016](adr/0016-files-follow-rows.md): a file is as visible as the row that points to it
- [ADR 0017](adr/0017-chits.md): paper slips on a desk, in the group's own colour
