# 1. Planning

Most of what makes an app good or bad is decided before the first line of code. This chapter is about
those decisions.

## Start with one sentence

> A private home base for one close friend group: plan hangouts, split money, and remember the good times,
> beside the group chat instead of replacing it.

A sentence like this is a tool. When someone suggests a feature, hold it up against the sentence. Public
profiles? No, it says *private*. Voice calls? No, the chat app already does that.

**Lesson:** if you can't say what the app is in one sentence, you aren't ready to code it.

## Know who it's for

One real group of friends, all on Android, all in India, all already on WhatsApp. Each fact settles an
argument:

| Fact | What it decided |
| --- | --- |
| All on Android | An installable APK is enough. No App Store fee or review |
| In India | Money is rupees, and paying means UPI |
| Already on WhatsApp | Don't build chat. Share links into it instead |
| Friends, not strangers | No moderation tools, but strong walls between groups |
| A student project | Free tiers only |

## Choose tools by what they remove

Every tool should delete work you'd otherwise do.

| Choice | The work it removes | What we gave up |
| --- | --- | --- |
| **React Native + Expo** | Writing the app twice for phone and web | Some control over native code |
| **Expo Router** | Wiring up navigation by hand: a file is a screen | Freedom to name files anything |
| **Supabase** | Building a server, sign-in and an API | Rules must live in SQL |
| **TypeScript** | Finding typos by running the app | A little typing |
| **GitHub Pages** | Paying for hosting | It serves files only, so no server code |

The first version of the plan was a web app you "install" from the browser. It changed because widgets,
haptics and reading the song that's playing all need native code. Changing the plan on day one cost an
evening. Changing it in month two would have cost the project. See
[ADR 0001](../adr/0001-expo-over-pwa.md).

## Write decisions down

Any choice that would be expensive to reverse gets an [ADR](../adr/): the context, the decision, and the
consequences, including the bad ones. Six months later nobody remembers *why*, and without the why, people
undo good decisions by accident.

## Find the riskiest thing and do it first

The scariest failure isn't a crash. It's one group seeing another group's data. So group isolation was
built on day one, with tests, before any feature that would depend on it
([chapter 3](03-database.md)). If your foundation is wrong, find out while there's nothing on top of it.

## Slice features vertically

A bad slice is "build all the database tables this week, and all the screens next week". Nothing works
until the end.

A good slice goes top to bottom and is useful alone: **expenses** meant the tables, the rules, the tests,
the screen and the docs, shipped together. Then **settling up**, the same way. After each one the app was a
bit more useful and still worked.

Every slice in this project followed the same steps:

1. Write down what "done" means for a person using it.
2. Design the tables and who may do what.
3. Write the migration and its tests. Run them locally.
4. Write the plain functions, with unit tests.
5. Write the screens.
6. Use it in a browser as two different people.
7. Update the docs, open a pull request, ship it ([the last chapter](90-testing-and-shipping.md)).

## Replan when you learn something

Partway through, the plan was a 16-week list. The owner looked at the app and said something was missing: it
was useful, but there was no reason to open it every day, and it should have the best ideas of the big
social apps without their bulk.

So the list was replaced by a [roadmap](../ROADMAP.md) with two useful parts:

- **One idea from each app.** Not "copy Discord" but "copy how Discord shows who's around".
- **Rules that say no.** Five tabs at most. One or two taps for common actions. A new feature fits an
  existing screen or replaces something.

Rules like that matter more than the feature list, because features are always tempting one at a time.

## Exercise

Pick an app you use daily. Write its one sentence, then list three features it has that break the sentence.
Would you remove them?
