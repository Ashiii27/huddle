# Every file, and where it's explained

Look up a file, then open its chapter for how it works.

## Screens

| File | What it does | Chapter |
| --- | --- | --- |
| [`src/app/_layout.tsx`](../../src/app/_layout.tsx) | The root. Wraps the app in theme and session, decides which screens exist, and reopens links that arrived too early | [5](05-app-shell.md) |
| [`src/app/(tabs)/_layout.tsx`](../../src/app/(tabs)/_layout.tsx) | Shows the tab bar. `TabsLayout` | [5](05-app-shell.md) |
| [`src/app/(tabs)/index.tsx`](../../src/app/(tabs)/index.tsx) | Home. `HomeScreen` | [10](10-home.md) |
| [`src/app/(tabs)/plans.tsx`](../../src/app/(tabs)/plans.tsx) | Every plan, the ones waiting for you first. `PlansScreen` | [9](09-plans.md) |
| [`src/app/(tabs)/money.tsx`](../../src/app/(tabs)/money.tsx) | Balances, settling up, expenses and payments. `MoneyScreen` | [7](07-expenses.md) |
| [`src/app/(tabs)/hangout.tsx`](../../src/app/(tabs)/hangout.tsx) | Everyone's faces, then photos, questions and spaces. `HangoutScreen` | [12](12-statuses.md) |
| [`src/app/sign-in.tsx`](../../src/app/sign-in.tsx) | Email link, code and Google. `SignInScreen` | [4](04-sign-in.md) |
| [`src/app/setup.tsx`](../../src/app/setup.tsx) | Pick your name. `SetupScreen` | [6](06-groups-and-invites.md) |
| [`src/app/welcome.tsx`](../../src/app/welcome.tsx) | Start a group or paste an invite. `WelcomeScreen` | [6](06-groups-and-invites.md) |
| [`src/app/join.tsx`](../../src/app/join.tsx) | Preview a group from an invite and join. `JoinScreen` | [6](06-groups-and-invites.md) |
| [`src/app/group.tsx`](../../src/app/group.tsx) | Members, invites, UPI ID, sign out, leave. `GroupScreen` | [6](06-groups-and-invites.md) |
| [`src/app/add-expense.tsx`](../../src/app/add-expense.tsx) | Add an expense. `AddExpenseScreen` | [7](07-expenses.md) |
| [`src/app/expense.tsx`](../../src/app/expense.tsx) | One expense with its shares and comments. `ExpenseScreen` | [7](07-expenses.md) |
| [`src/app/money-history.tsx`](../../src/app/money-history.tsx) | Who changed what, and when. `MoneyHistoryScreen` | [20](20-money-history.md) |
| [`src/app/new-plan.tsx`](../../src/app/new-plan.tsx) | Make a plan. `NewPlanScreen` | [9](09-plans.md) |
| [`src/app/new-poll.tsx`](../../src/app/new-poll.tsx) | Ask the group something. `NewPollScreen` | [13](13-polls.md) |
| [`src/app/memories.tsx`](../../src/app/memories.tsx) | The Memory Wall. `MemoriesScreen` | [18](18-memory-wall.md) |
| [`src/app/photo.tsx`](../../src/app/photo.tsx) | One photo with reactions and comments. `PhotoScreen` | [17](17-photos.md) |
| [`src/app/space.tsx`](../../src/app/space.tsx) | One space and its posts. `SpaceScreen` | [14](14-spaces.md) |
| [`src/app/post.tsx`](../../src/app/post.tsx) | One post and its comments. `PostScreen` | [14](14-spaces.md) |
| [`src/app/plan.tsx`](../../src/app/plan.tsx) | One plan: answer, confirm, share, comment. `PlanScreen` | [9](09-plans.md) |
| [`src/app/privacy.tsx`](../../src/app/privacy.tsx) | The public privacy page Google asks for. `PrivacyScreen`, built from small `Paragraph`s | [4](04-sign-in.md) |

## Components

| File | What it does | Chapter |
| --- | --- | --- |
| [`src/components/app-tabs.tsx`](../../src/components/app-tabs.tsx) | The tab bar on Android | [5](05-app-shell.md) |
| [`src/components/app-tabs.web.tsx`](../../src/components/app-tabs.web.tsx) | The tab bar in a browser | [5](05-app-shell.md) |
| [`src/components/screen.tsx`](../../src/components/screen.tsx) | `Screen`, the frame of every page, with paper (`Card`), headings and columns to put in it | [5](05-app-shell.md) |
| [`src/components/pile.tsx`](../../src/components/pile.tsx) | `Pile`: the slips that need you, one on top | [23](23-design.md) |
| [`src/components/plan-slip.tsx`](../../src/components/plan-slip.tsx) | `planSlip` and `PlanVotes`: a plan you can answer in place | [10](10-home.md) |
| [`src/components/ticket.tsx`](../../src/components/ticket.tsx) | `PlanTicket`: a plan that's on, with its date on a stub | [9](09-plans.md) |
| [`src/components/vote-row.tsx`](../../src/components/vote-row.tsx) | `VoteRow`: a choice, who picked it, and whether it's winning | [23](23-design.md) |
| [`src/components/row-link.tsx`](../../src/components/row-link.tsx) | `RowLink`: a row that opens a screen | [23](23-design.md) |
| [`src/components/loading.tsx`](../../src/components/loading.tsx) | `Loading`: blank slips while the real ones load | [23](23-design.md) |
| [`src/components/icon.tsx`](../../src/components/icon.tsx) | `Icon`: one icon from our own icon font | [23](23-design.md) |
| [`src/components/form.tsx`](../../src/components/form.tsx) | `TextField`, `Button`, `IconButton`, `Choice`, `ErrorText` | [5](05-app-shell.md) |
| [`src/components/themed-text.tsx`](../../src/components/themed-text.tsx) | `ThemedText`: text that follows light and dark mode | [5](05-app-shell.md) |
| [`src/components/themed-view.tsx`](../../src/components/themed-view.tsx) | `ThemedView`: the same for boxes | [5](05-app-shell.md) |
| [`src/components/group-identity.tsx`](../../src/components/group-identity.tsx) | The group's emoji and colour, and their pickers | [6](06-groups-and-invites.md) |
| [`src/components/settle-up.tsx`](../../src/components/settle-up.tsx) | Your bills, payments between the others, and past payments | [8](08-settling-up.md) |
| [`src/components/balance-table.tsx`](../../src/components/balance-table.tsx) | `BalanceTable`: who is owed and who owes | [8](08-settling-up.md) |
| [`src/components/stamp.tsx`](../../src/components/stamp.tsx) | `Stamp`: lands on a slip when something is finished | [23](23-design.md) |
| [`src/components/ledger.tsx`](../../src/components/ledger.tsx) | `Ledger`: ruled rows with a date in the margin | [23](23-design.md) |
| [`src/components/upi-id-card.tsx`](../../src/components/upi-id-card.tsx) | `UpiIdCard`: save your UPI ID | [8](08-settling-up.md) |
| [`src/components/avatar.tsx`](../../src/components/avatar.tsx) | A person's picture or initial, and a few together | [21](21-profile-pictures.md) |
| [`src/components/profile-picture.tsx`](../../src/components/profile-picture.tsx) | Choose, change or remove your picture | [21](21-profile-pictures.md) |
| [`src/components/receipt-card.tsx`](../../src/components/receipt-card.tsx) | The bill on an expense | [22](22-receipts.md) |
| [`src/components/whole-picture.tsx`](../../src/components/whole-picture.tsx) | A picture at its own shape | [22](22-receipts.md) |
| [`src/components/comments.tsx`](../../src/components/comments.tsx) | Comments on a plan or expense | [11](11-comments-and-nudges.md) |
| [`src/components/nudge-button.tsx`](../../src/components/nudge-button.tsx) | The one-tap reminder | [11](11-comments-and-nudges.md) |
| [`src/components/whos-around.tsx`](../../src/components/whos-around.tsx) | Everyone's faces, statuses, joining, and the mood picker | [12](12-statuses.md) |
| [`src/components/polls.tsx`](../../src/components/polls.tsx) | Polls on Home and Hangout | [13](13-polls.md) |
| [`src/components/spaces-card.tsx`](../../src/components/spaces-card.tsx) | The list of spaces, and opening one | [14](14-spaces.md) |
| [`src/components/members-card.tsx`](../../src/components/members-card.tsx) | The member list, and naming people | [15](15-nicknames.md) |
| [`src/components/group-banner.tsx`](../../src/components/group-banner.tsx) | The owner's editor for the group's name, motto, emoji and colour | [15](15-nicknames.md) |
| [`src/components/back-arrow.tsx`](../../src/components/back-arrow.tsx) | `BackArrow`: the way back in a browser, big enough for a thumb | [23](23-design.md) |
| [`src/components/invitation.tsx`](../../src/components/invitation.tsx) | `Invitation`: the group's own card, on an invite and in the editor | [6](06-groups-and-invites.md) |
| [`src/components/reactions.tsx`](../../src/components/reactions.tsx) | The emoji under things, and the picker | [16](16-reactions.md) |
| [`src/components/photos-card.tsx`](../../src/components/photos-card.tsx) | The last 24 hours in photos, and adding one | [17](17-photos.md) |
| [`src/components/add-photo.tsx`](../../src/components/add-photo.tsx) | Choose, preview, caption and share a photo | [18](18-memory-wall.md) |
| [`src/components/photo-grid.tsx`](../../src/components/photo-grid.tsx) | Square photos, three to a row | [18](18-memory-wall.md) |
| [`src/components/print.tsx`](../../src/components/print.tsx) | `Print`: a photo from today, as a print | [23](23-design.md) |
| [`src/components/plan-photos.tsx`](../../src/components/plan-photos.tsx) | Photos from a plan that has happened | [18](18-memory-wall.md) |
| [`src/components/demo-bar.tsx`](../../src/components/demo-bar.tsx) | Says this is a demo, and leaves it | [19](19-demo.md) |
| [`src/components/external-link.tsx`](../../src/components/external-link.tsx) | `ExternalLink`: opens a site in a new tab on the web, or an in-app browser on a phone | [5](05-app-shell.md) |

## Hooks

| File | What it does | Chapter |
| --- | --- | --- |
| [`src/hooks/use-group-data.ts`](../../src/hooks/use-group-data.ts) | Load something for the group whenever the screen comes into view | [5](05-app-shell.md) |
| [`src/hooks/use-money.ts`](../../src/hooks/use-money.ts) | `useMoney`: `useGroupData` for balances and expenses | [5](05-app-shell.md) |
| [`src/hooks/use-plans.ts`](../../src/hooks/use-plans.ts) | `usePlans`: `useGroupData` for plans | [5](05-app-shell.md) |
| [`src/hooks/use-nudges.ts`](../../src/hooks/use-nudges.ts) | `useNudges`: `useGroupData` for nudges | [11](11-comments-and-nudges.md) |
| [`src/hooks/use-answer.ts`](../../src/hooks/use-answer.ts) | `useAnswer`: your ticks on a plan, and sending them | [9](09-plans.md) |
| [`src/hooks/use-choice.ts`](../../src/hooks/use-choice.ts) | `useChoice`: a tap that shows at once and saves behind it | [13](13-polls.md) |
| [`src/hooks/use-action.ts`](../../src/hooks/use-action.ts) | `useAction`: run one change at a time and show its error | [13](13-polls.md) |
| [`src/hooks/use-keyboard-overlap.ts`](../../src/hooks/use-keyboard-overlap.ts) | `useKeyboardOverlap`: how much of a page the keyboard covers | [5](05-app-shell.md) |
| [`src/hooks/use-theme.tsx`](../../src/hooks/use-theme.tsx) | `useTheme`: the current colours, in the group's ink. `useSurface`: which paper you're on | [23](23-design.md) |
| [`src/hooks/use-motion.ts`](../../src/hooks/use-motion.ts) | `useMotion`: how long things take to move, or no time at all | [23](23-design.md) |
| [`src/hooks/use-color-scheme.ts`](../../src/hooks/use-color-scheme.ts) | Light or dark, on a phone | [5](05-app-shell.md) |
| [`src/hooks/use-color-scheme.web.ts`](../../src/hooks/use-color-scheme.web.ts) | Light or dark, in a browser. `useColorScheme` starts as light to match the page that was built in advance, then `subscribe` tells it when the setting changes | [5](05-app-shell.md) |

## Logic

| File | What it does | Chapter |
| --- | --- | --- |
| [`src/lib/supabase.ts`](../../src/lib/supabase.ts) | The connection to Supabase, and where tokens are kept | [2](02-project-setup.md) |
| [`src/lib/session.tsx`](../../src/lib/session.tsx) | Who's signed in, their profile and group | [4](04-sign-in.md) |
| [`src/lib/auth-links.ts`](../../src/lib/auth-links.ts) | Reads tokens and errors from a sign-in link | [4](04-sign-in.md) |
| [`src/lib/pending-link.ts`](../../src/lib/pending-link.ts) | Remembers a link that arrived too early | [5](05-app-shell.md) |
| [`src/lib/invites.ts`](../../src/lib/invites.ts) | Making and reading invite links | [6](06-groups-and-invites.md) |
| [`src/lib/money-history.ts`](../../src/lib/money-history.ts) | Everything done to the group's money, from rows we already keep | [20](20-money-history.md) |
| [`src/lib/money.ts`](../../src/lib/money.ts) | Rupees, splitting, simplifying debts, UPI links | [7](07-expenses.md) |
| [`src/lib/expenses.ts`](../../src/lib/expenses.ts) | People, expenses and balances | [7](07-expenses.md) |
| [`src/lib/bills.ts`](../../src/lib/bills.ts) | Which bills you see, and one you've just settled | [8](08-settling-up.md) |
| [`src/lib/settlements.ts`](../../src/lib/settlements.ts) | Payments between friends | [8](08-settling-up.md) |
| [`src/lib/plans.ts`](../../src/lib/plans.ts) | Loading and changing plans | [9](09-plans.md) |
| [`src/lib/plan-times.ts`](../../src/lib/plan-times.ts) | Dates and picking the favourite option | [9](09-plans.md) |
| [`src/lib/plan-share.ts`](../../src/lib/plan-share.ts) | Plan links and the WhatsApp message | [10](10-home.md) |
| [`src/lib/activity.ts`](../../src/lib/activity.ts) | What friends did lately | [10](10-home.md) |
| [`src/lib/needs-me.ts`](../../src/lib/needs-me.ts) | What's waiting for me, most urgent first | [10](10-home.md) |
| [`src/lib/latest-only.ts`](../../src/lib/latest-only.ts) | `latestOnly`: one save at a time, and the newest tap wins | [13](13-polls.md) |
| [`src/lib/ink.ts`](../../src/lib/ink.ts) | Readable colours from any group colour | [23](23-design.md) |
| [`src/lib/comments.ts`](../../src/lib/comments.ts) | Loading, threading and writing comments | [11](11-comments-and-nudges.md) |
| [`src/lib/nudges.ts`](../../src/lib/nudges.ts) | Loading and sending nudges | [11](11-comments-and-nudges.md) |
| [`src/lib/statuses.ts`](../../src/lib/statuses.ts) | Statuses, and the words shown for them | [12](12-statuses.md) |
| [`src/lib/polls.ts`](../../src/lib/polls.ts) | Loading polls, voting, and who won | [13](13-polls.md) |
| [`src/lib/spaces.ts`](../../src/lib/spaces.ts) | Spaces and posts | [14](14-spaces.md) |
| [`src/lib/people.ts`](../../src/lib/people.ts) | Everyone's name, nickname, title and role | [15](15-nicknames.md) |
| [`src/lib/reactions.ts`](../../src/lib/reactions.ts) | Grouping reactions, and reacting | [16](16-reactions.md) |
| [`src/lib/photos.ts`](../../src/lib/photos.ts) | Loading, sharing and deleting photos | [17](17-photos.md) |
| [`src/lib/photo-files.ts`](../../src/lib/photo-files.ts) | Choosing, taking and shrinking a photo | [17](17-photos.md) |
| [`src/lib/avatars.ts`](../../src/lib/avatars.ts) | Picture links that are remembered, and changing yours | [21](21-profile-pictures.md) |
| [`src/lib/receipts.ts`](../../src/lib/receipts.ts) | Attach, load and remove a receipt | [22](22-receipts.md) |
| [`src/lib/uploads.ts`](../../src/lib/uploads.ts) | Reading a chosen file, and naming it | [21](21-profile-pictures.md) |
| [`src/lib/demo.ts`](../../src/lib/demo.ts) | A stand-in for the database, in memory | [19](19-demo.md) |
| [`src/lib/demo-data.ts`](../../src/lib/demo-data.ts) | The made-up group | [19](19-demo.md) |
| [`src/lib/haptics.ts`](../../src/lib/haptics.ts) | `successHaptic`: a small buzz when something works. Does nothing on the web | [5](05-app-shell.md) |

## Unit tests

| File | What it does | Chapter |
| --- | --- | --- |
| [`src/lib/__tests__/money-history.test.ts`](../../src/lib/__tests__/money-history.test.ts) | Paging that never skips a change | [20](20-money-history.md) |
| [`src/lib/__tests__/bills.test.ts`](../../src/lib/__tests__/bills.test.ts) | Stamping a bill, and undoing the right payment | [8](08-settling-up.md) |
| [`src/lib/__tests__/money.test.ts`](../../src/lib/__tests__/money.test.ts) | Rupees, splitting, debts, UPI links | [7](07-expenses.md) |
| [`src/lib/__tests__/invites.test.ts`](../../src/lib/__tests__/invites.test.ts) | Every odd way a friend might paste an invite | [6](06-groups-and-invites.md) |
| [`src/lib/__tests__/auth-links.test.ts`](../../src/lib/__tests__/auth-links.test.ts) | Tokens and errors in links | [4](04-sign-in.md) |
| [`src/lib/__tests__/plan-times.test.ts`](../../src/lib/__tests__/plan-times.test.ts) | Days across a year's end, times already past, ties | [9](09-plans.md) |
| [`src/lib/__tests__/plan-share.test.ts`](../../src/lib/__tests__/plan-share.test.ts) | Links and messages | [10](10-home.md) |
| [`src/lib/__tests__/activity.test.ts`](../../src/lib/__tests__/activity.test.ts) | Order, limits and what's left out | [10](10-home.md) |
| [`src/lib/__tests__/needs-me.test.ts`](../../src/lib/__tests__/needs-me.test.ts) | What comes first, and what's left out | [10](10-home.md) |
| [`src/lib/__tests__/ink.test.ts`](../../src/lib/__tests__/ink.test.ts) | Every group colour stays readable, in light and dark | [23](23-design.md) |
| [`src/lib/__tests__/comments-nudges.test.ts`](../../src/lib/__tests__/comments-nudges.test.ts) | Threads, daily limits, and nudges that clear | [11](11-comments-and-nudges.md) |
| [`src/lib/__tests__/statuses.test.ts`](../../src/lib/__tests__/statuses.test.ts) | Sorting, ending and wording | [12](12-statuses.md) |
| [`src/lib/__tests__/polls.test.ts`](../../src/lib/__tests__/polls.test.ts) | Closing time, your vote, ties | [13](13-polls.md) |
| [`src/lib/__tests__/latest-only.test.ts`](../../src/lib/__tests__/latest-only.test.ts) | Your last tap wins | [13](13-polls.md) |
| [`src/lib/__tests__/spaces.test.ts`](../../src/lib/__tests__/spaces.test.ts) | Suggested spaces | [14](14-spaces.md) |
| [`src/lib/__tests__/people.test.ts`](../../src/lib/__tests__/people.test.ts) | Which name is shown | [15](15-nicknames.md) |
| [`src/lib/__tests__/reactions.test.ts`](../../src/lib/__tests__/reactions.test.ts) | Order and summary | [16](16-reactions.md) |
| [`src/lib/__tests__/photos.test.ts`](../../src/lib/__tests__/photos.test.ts) | Time left, and months | [17](17-photos.md) |
| [`src/lib/__tests__/avatars.test.ts`](../../src/lib/__tests__/avatars.test.ts) | When links are asked for again | [21](21-profile-pictures.md) |
| [`src/lib/__tests__/demo.test.ts`](../../src/lib/__tests__/demo.test.ts) | The app's real loaders, running on the demo | [19](19-demo.md) |
| [`src/lib/__tests__/guide.test.js`](../../src/lib/__tests__/guide.test.js) | Keeps this course matching the code | [Intro](README.md) |

## Styles and types

| File | What it does | Chapter |
| --- | --- | --- |
| [`src/constants/theme.ts`](../../src/constants/theme.ts) | Every colour, font, gap and duration, by name | [23](23-design.md) |
| [`src/constants/icons.ts`](../../src/constants/icons.ts) | The icons we have, and where they sit in the fonts | [23](23-design.md) |
| [`src/global.css`](../../src/global.css) | The desk behind the web version, and the ring around what the keyboard is on | [5](05-app-shell.md) |
| [`src/css.d.ts`](../../src/css.d.ts) | Tells TypeScript that importing a `.css` file is fine | [5](05-app-shell.md) |

## Database migrations

| File | What it does | Chapter |
| --- | --- | --- |
| [`supabase/migrations/20261219000000_init_groups.sql`](../../supabase/migrations/20261219000000_init_groups.sql) | Profiles, groups, memberships, invites, and the membership rule | [3](03-database.md) |
| [`supabase/migrations/20261219010000_invite_redemption.sql`](../../supabase/migrations/20261219010000_invite_redemption.sql) | Creating, previewing and redeeming invites | [6](06-groups-and-invites.md) |
| [`supabase/migrations/20261226000000_membership_end_is_final.sql`](../../supabase/migrations/20261226000000_membership_end_is_final.sql) | Leaving is one-way | [3](03-database.md) |
| [`supabase/migrations/20261226010000_expenses.sql`](../../supabase/migrations/20261226010000_expenses.sql) | Expenses, shares and balances | [7](07-expenses.md) |
| [`supabase/migrations/20261227000000_settlements.sql`](../../supabase/migrations/20261227000000_settlements.sql) | Payments, and balances that count them | [8](08-settling-up.md) |
| [`supabase/migrations/20261227010000_fix_upi_id_check.sql`](../../supabase/migrations/20261227010000_fix_upi_id_check.sql) | Fixes a rule that refused every UPI ID | [8](08-settling-up.md) |
| [`supabase/migrations/20261227020000_plans.sql`](../../supabase/migrations/20261227020000_plans.sql) | Plans, options, answers and votes | [9](09-plans.md) |
| [`supabase/migrations/20261228000000_comments_and_nudges.sql`](../../supabase/migrations/20261228000000_comments_and_nudges.sql) | Comments and nudges | [11](11-comments-and-nudges.md) |
| [`supabase/migrations/20261228010000_statuses.sql`](../../supabase/migrations/20261228010000_statuses.sql) | Statuses and who joined them | [12](12-statuses.md) |
| [`supabase/migrations/20261228020000_polls.sql`](../../supabase/migrations/20261228020000_polls.sql) | Polls, choices and votes | [13](13-polls.md) |
| [`supabase/migrations/20261228030000_spaces.sql`](../../supabase/migrations/20261228030000_spaces.sql) | Spaces, posts, and comments on posts | [14](14-spaces.md) |
| [`supabase/migrations/20261228040000_group_personality.sql`](../../supabase/migrations/20261228040000_group_personality.sql) | Nicknames, titles, the motto | [15](15-nicknames.md) |
| [`supabase/migrations/20261228050000_reactions.sql`](../../supabase/migrations/20261228050000_reactions.sql) | Reactions | [16](16-reactions.md) |
| [`supabase/migrations/20261228060000_photos.sql`](../../supabase/migrations/20261228060000_photos.sql) | The bucket, photos, and clean-up | [17](17-photos.md) |
| [`supabase/migrations/20261228070000_memory_wall.sql`](../../supabase/migrations/20261228070000_memory_wall.sql) | Keeping photos, and photos on plans | [18](18-memory-wall.md) |
| [`supabase/migrations/20261228080000_profile_pictures.sql`](../../supabase/migrations/20261228080000_profile_pictures.sql) | The picture bucket, and one clean-up for every bucket | [21](21-profile-pictures.md) |
| [`supabase/migrations/20261228090000_receipts.sql`](../../supabase/migrations/20261228090000_receipts.sql) | The receipt bucket, and `set_receipt` | [22](22-receipts.md) |

## Database tests

| File | What it does | Chapter |
| --- | --- | --- |
| [`supabase/tests/rls_cross_group.test.sql`](../../supabase/tests/rls_cross_group.test.sql) | One group can't see or touch another | [3](03-database.md) |
| [`supabase/tests/membership_end.test.sql`](../../supabase/tests/membership_end.test.sql) | Nobody walks back in without an invite | [3](03-database.md) |
| [`supabase/tests/invites.test.sql`](../../supabase/tests/invites.test.sql) | An invite's whole life | [6](06-groups-and-invites.md) |
| [`supabase/tests/expenses.test.sql`](../../supabase/tests/expenses.test.sql) | Totals, balances, deleting, isolation | [7](07-expenses.md) |
| [`supabase/tests/settlements.test.sql`](../../supabase/tests/settlements.test.sql) | Who may record and undo, and no overpaying | [8](08-settling-up.md) |
| [`supabase/tests/profile_upi.test.sql`](../../supabase/tests/profile_upi.test.sql) | UPI IDs that should and shouldn't be accepted | [8](08-settling-up.md) |
| [`supabase/tests/plans.test.sql`](../../supabase/tests/plans.test.sql) | Answering, deadlines, confirming, isolation | [9](09-plans.md) |
| [`supabase/tests/comments_nudges.test.sql`](../../supabase/tests/comments_nudges.test.sql) | Replies, deleting, daily limits, isolation | [11](11-comments-and-nudges.md) |
| [`supabase/tests/statuses.test.sql`](../../supabase/tests/statuses.test.sql) | Replacing, expiring, joining, isolation | [12](12-statuses.md) |
| [`supabase/tests/polls.test.sql`](../../supabase/tests/polls.test.sql) | Voting, closing, deleting, isolation | [13](13-polls.md) |
| [`supabase/tests/spaces.test.sql`](../../supabase/tests/spaces.test.sql) | Posting, commenting, deleting, limits, isolation | [14](14-spaces.md) |
| [`supabase/tests/group_personality.test.sql`](../../supabase/tests/group_personality.test.sql) | Naming, borrowing names, the banner, isolation | [15](15-nicknames.md) |
| [`supabase/tests/reactions.test.sql`](../../supabase/tests/reactions.test.sql) | One each, replacing, disappearing, isolation | [16](16-reactions.md) |
| [`supabase/tests/photos.test.sql`](../../supabase/tests/photos.test.sql) | Uploading, sharing, expiring, clean-up, isolation | [17](17-photos.md) |
| [`supabase/tests/memory_wall.test.sql`](../../supabase/tests/memory_wall.test.sql) | Who may keep, plans, limits, isolation | [18](18-memory-wall.md) |
| [`supabase/tests/profile_pictures.test.sql`](../../supabase/tests/profile_pictures.test.sql) | Your own folder, who can open one, clean-up | [21](21-profile-pictures.md) |
| [`supabase/tests/receipts.test.sql`](../../supabase/tests/receipts.test.sql) | Who can add, see and remove one, clean-up | [22](22-receipts.md) |

## Server functions

| File | What it does | Chapter |
| --- | --- | --- |
| [`supabase/functions/clean-photos/index.ts`](../../supabase/functions/clean-photos/index.ts) | Deletes the files of photos that are gone | [17](17-photos.md) |

## Automation

| File | What it does | Chapter |
| --- | --- | --- |
| [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | Checks every pull request | [Last](90-testing-and-shipping.md) |
| [`.github/workflows/deploy-web.yml`](../../.github/workflows/deploy-web.yml) | Publishes the website | [Last](90-testing-and-shipping.md) |
| [`.github/workflows/clean-photos.yml`](../../.github/workflows/clean-photos.yml) | Calls the clean-up function every hour | [17](17-photos.md) |
| [`.github/workflows/supabase-keepalive.yml`](../../.github/workflows/supabase-keepalive.yml) | Keeps the free database awake | [Last](90-testing-and-shipping.md) |

## Configuration

| File | What it does | Chapter |
| --- | --- | --- |
| [`package.json`](../../package.json) | Libraries and commands | [2](02-project-setup.md) |
| [`app.json`](../../app.json) | The app's name, icon, link scheme and web address | [2](02-project-setup.md) |
| [`eas.json`](../../eas.json) | Cloud builds | [2](02-project-setup.md) |
| [`tsconfig.json`](../../tsconfig.json) | Type checking and the `@/` shortcut | [2](02-project-setup.md) |
| [`eslint.config.js`](../../eslint.config.js) | Lint rules | [2](02-project-setup.md) |
