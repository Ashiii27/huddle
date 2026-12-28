# Build Huddle from scratch

A course on how this app was planned and built, written for someone who knows a little JavaScript and
wants to understand every file. It goes in the order things were really built, including the mistakes.

## How to use it

1. Read the chapters in order the first time. Each one builds on the last.
2. Keep the real file open beside the chapter. Snippets are shortened; the file has everything.
3. Do the exercise at the end of each chapter before reading on. They're small.
4. Later, use [files.md](files.md) to look up any file.

To run the app while you read, follow [SETUP.md](../SETUP.md).

## Chapters

| # | Chapter | You'll learn |
| --- | --- | --- |
| 1 | [Planning](01-planning.md) | Deciding what to build, what to leave out, and how to slice it |
| 2 | [Project setup](02-project-setup.md) | The tools, the folders, and what each config file is for |
| 3 | [The database and row level security](03-database.md) | How one rule keeps every group's data private |
| 4 | [Signing in](04-sign-in.md) | Email links, Google, and sessions, without passwords |
| 5 | [The app's skeleton](05-app-shell.md) | Routing, guards, shared components, loading data |
| 6 | [Groups and invites](06-groups-and-invites.md) | Secret links done safely |
| 7 | [Expenses](07-expenses.md) | Handling money without losing a paisa |
| 8 | [Settling up](08-settling-up.md) | An algorithm, a payment link, and an honest ledger |
| 9 | [The Hangout Planner](09-plans.md) | Turning "when are you free?" into a decision |
| 10 | [Home and sharing](10-home.md) | Making an app feel light |
| 11 | [Comments and nudges](11-comments-and-nudges.md) | Conversation without a chat, limits people can't dodge |
| 12 | [Who's around](12-statuses.md) | Data that expires |
| 13 | [Quick polls](13-polls.md) | Letting a primary key do the work, and sharing a pattern |
| 14 | [Spaces](14-spaces.md) | Extending a table without breaking the live app |
| 15 | [Nicknames and titles](15-nicknames.md) | One place for names, and thinking about misuse |
| 16 | [Reactions](16-reactions.md) | One small component used in four places |
| 17 | [Photos that disappear](17-photos.md) | Private files, secrets on a server, and keeping a promise |
| 18 | [The Memory Wall](18-memory-wall.md) | Adding a feature by changing one value |
| 19 | [The demo](19-demo.md) | Swapping out one part because everything goes through it |
| 20 | [Money history](20-money-history.md) | Building a feature from data you already have |
| 21 | [Profile pictures](21-profile-pictures.md) | Reusing a rule, and remembering answers |
| 22 | [Receipts](22-receipts.md) | The third time is quick, and where the shared parts end |
| 23 | [The design](23-design.md) | One idea for the whole app, and colours that stay readable |
| Last | [Testing and shipping](90-testing-and-shipping.md) | Proving it works, and releasing in the right order |

## Words you'll meet

| Word | Meaning |
| --- | --- |
| Component | A function that returns a piece of screen |
| Hook | A function starting with `use` that gives a component state or data |
| State | A value a component remembers. Changing it redraws the component |
| Route | A screen with an address, such as `/plan` |
| Migration | A SQL file that changes the database's structure. Applied once, in order, never edited after |
| RLS | Row Level Security: rules inside Postgres deciding which rows each person can touch |
| Policy | One such rule |
| RPC | Calling a database function from the app |
| JWT | A signed token proving who you are. Sent with every request |
| Paise | Hundredths of a rupee. All money here is a whole number of them |
| ADR | Architecture decision record: a short note on a choice that's hard to undo |

## Keeping it true

`src/lib/__tests__/guide.test.js` checks this folder. It fails if a snippet no longer matches the file it
came from, or if a source file is missing from [files.md](files.md). If you change code and that test
fails, update the chapter in the same pull request.
