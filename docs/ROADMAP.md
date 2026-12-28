# Roadmap

- Status: accepted by the owner on 28 December 2026
- What's built so far is in [STATUS.md](STATUS.md).

## What Huddle is

A private app for one close friend group. It takes the one thing each big app is loved for, keeps
the parts that suit a small group, and stays light enough that anyone can use it without being shown
how. The group chat stays on WhatsApp.

**We'll know it works when** the group has planned one real hangout and settled one real bill in
Huddle, and most of the group opens it on most days without being reminded.

## Rules that keep it light

1. **Home answers one question:** what's happening with my friends?
2. **One or two taps** for anything people do often.
3. **Five tabs at most.** There are four today: Home, Plans, Money and Hangout, with members and
   invites inside Hangout. Memories may become the fifth.
4. **A new feature fits an existing screen or replaces something.** Otherwise it waits.
5. **Nobody is scored.** No follower counts, public profiles, streaks or endless feed.

## Comments and follow-ups, not chat

People can talk about a thing in Huddle, but there is no live chat.

**Included**
- Short comments on a plan, an expense, a photo or a post in a space, such as "can we do 8 instead?"
- Replies to a comment, one level deep.
- Quick emoji reactions on photos, posts, statuses, songs and comments.
- Follow-ups: a one-tap nudge to people who haven't answered a plan or paid, limited so nobody gets
  pestered.

**Left to WhatsApp**
- Group chat, direct messages, calls, voice notes, typing indicators and read receipts.
- Photos or files inside comments.

A "Share to WhatsApp" button on plans takes longer conversations back to the group chat.

## The stages

Each stage is useful by itself and ships before the next one starts.

### 1. Lighter and quicker (done, 28 December 2026)

| Build | Done when |
| --- | --- |
| Tidy Home around "what's happening", and remove the empty "Friends' moods" card until it has content | Everything on Home is useful |
| Quicker ways to add an expense and answer a plan | Common actions take one or two taps from Home, plus any typing |
| Comments and replies on plans and expenses | A question about a plan gets answered on the plan |
| Share a plan to WhatsApp | The shared link opens the right plan |

### 2. The group's own place

The Group tab becomes the Hangout tab. This is what Discord does best, sized for one friend group:
no servers, permissions, bots or public communities.

| Build | Done when |
| --- | --- |
| Who's around: "I'm free", "up for chai" or "gaming", clearing itself after a few hours. **Built** | Setting it, or joining a friend's, takes one tap |
| Spaces: a few topic boards such as Trips, Food or Memes, with posts and comments. **Built** | A post is easy to find a week later |
| Quick polls. **Built** | Asking takes seconds and voting takes one tap |
| Group personality: nicknames, fun titles and a group banner. **Built** | Anyone can remove a title given to them |
| Mood: an emoji and an optional few words. It shares one status with "who's around" ([ADR 0008](adr/0008-one-status-that-expires.md)). **Built** | It shows on Home beside each friend |
| Photos for the group, with an optional daily prompt and no penalty for skipping | Taking and posting one takes seconds |
| Photos disappear after 24 hours unless saved. **Built** | Expired photos are deleted from storage, not only hidden |
| Reactions on photos, posts, statuses and comments, plus comments on photos. **Built** | One tap to react |

### 3. Reaching people outside the app

This stage needs a **new Android build** and a free Firebase project. Builds are on hold, so it starts
only when the owner says so.

| Build | Done when |
| --- | --- |
| Notifications for new plans, confirmed plans, expenses, replies and nudges | They arrive on a real phone, with no amounts shown on the lock screen |
| Simple controls for which notifications you get | Each kind can be turned off |
| Home-screen photo widget | A friend's latest photo appears without opening the app |
| Music, like Airbuds: see what friends are playing, react to it, and "Listen too" in YT Music | A friend's current song shows in Huddle, and only for people who turned sharing on |
| Music widget | Friends' latest songs appear without opening the app |

The same build is used to try settling up, the planner and real GPay, PhonePe and Paytm payments on a
phone, none of which has been done yet.

### 4. Memories

| Build | Done when |
| --- | --- |
| Memory Wall made from saved photos. **Built** | Saved photos can be browsed by month |
| Photos attached to a finished plan. **Built** | A hangout and its photos sit together |

### 5. Demo mode. **Built**

A "Try demo" button that opens a made-up group with sample data, so a visitor can explore without an
account. It comes here so there is more to show. If interviews come up sooner, it can move ahead of any
stage.

### 6. Only if the group asks

- "Decide for us" picker for food, films or places.
- Drop-in voice room. It's the hardest feature here, needs a new build and may not fit the free tier,
  so it starts as a small experiment.
- Weekly music recap for the group.
- More widgets, several groups per person, export, offline use and iOS.

## Smaller jobs to fit in along the way

- Reliable sign-in emails (Google sign-in covers this for now).
- Receipt photos.
- A history of money changes. **Built**
- Profile pictures, which will matter more from stage 2.
- Applying database changes automatically, and choosing a license.

## Things to watch

- **Free storage.** Photos are the first feature that can outgrow the free tier. Shrink them before
  upload, let them expire, and check Supabase's current limits before starting stage 2.
- **Photo privacy.** Private storage, location data stripped before upload, and tests proving another
  group can't open a photo.
- **Music permission.** Android can only show what's playing if the person grants access to their
  notifications, which is a broad permission. Sharing is off by default, easy to pause, and Huddle
  reads only the song. It works on Android only, not on the website.
- **Notification fatigue.** Too many and people mute the app, so quiet by default.
- **UPI links.** Some payment apps may block links to personal UPI IDs. Recording a payment by hand
  already works as a fallback.

## Changes from the old plan

| Change | Why |
| --- | --- |
| Status, mood and photos move up | They give people a daily reason to open the app |
| Comments, replies, reactions and nudges added | Small conversations stay with the thing they're about |
| Hangout tab with spaces, who's around, polls and group personality added | Huddle should feel like the group's own place |
| Disappearing photos and photo widget added | Everyday sharing without a feed |
| Notifications move after the daily features | They need a new build, and one build can cover several things |
| Demo mode moves later | Daily use comes before showing the app off |
| Music moves up from the old Phase 3 | It gives friends something to react to, and shares the stage 3 build |
| "Decide for us" becomes optional | Quick polls cover most of it |

## Decisions for the owner

1. **Who can save a photo to the Memory Wall?** Suggested: only the person who took it, because
   everyone else posted expecting it to disappear.
2. **Does the daily photo prompt come at a fixed or a surprise time?** Suggested: no set time until
   notifications exist, then a surprise time during the day.
3. **How often can someone be nudged?** Suggested: once a day for each plan or payment.
