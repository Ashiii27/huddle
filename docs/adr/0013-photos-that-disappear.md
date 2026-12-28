# ADR 0013: Photos disappear after 24 hours, and their files really go

- Status: accepted
- Date: 2026-12-28

## Context

People share more when it doesn't last. But "disappears" is a promise: hiding a photo while keeping the file would break
it. Photos are also the first thing in Huddle that takes real space, and the free plan has 1 GB. A phone photo can also
carry the exact place it was taken.

## Decision

Defined in `supabase/migrations/20261228060000_photos.sql`:

- **A private bucket.** The app gets links that work for an hour.
- **A row makes a file visible.** The rule for opening a file asks whether you can see its row in `photos`. Once that
  expires after 24 hours, nobody can get a new link, not even whoever took it.
- **An hourly job deletes the files.** Supabase only deletes files through its Storage API, so the `clean-photos` Edge
  Function does it, called by a GitHub workflow. It removes every file without a visible row, so expired photos, deleted
  ones and uploads that were never shared all go the same way.
- **Comments and reactions on a photo go with it.**
- **Photos are redrawn on the phone before upload**: at most 1600 pixels, as a JPEG. Redrawing drops the location, time
  and phone model hidden in the original.
- **30 uploads a day each, 2 MB at most**, enforced by the bucket's rules.

## Consequences

- A link made just before a photo expires works for up to an hour more, or until the file is deleted.
- The file goes one to two hours after the photo does, later if GitHub is slow to start the job. Nobody can get a link to
  it in that time.
- Friends can still take a screenshot. Nothing can prevent that.
- Anyone could call `clean-photos` early. It takes no input and only deletes what's already dead.
- Phones need a new app build, because choosing and shrinking photos uses native code. The website works at once.
