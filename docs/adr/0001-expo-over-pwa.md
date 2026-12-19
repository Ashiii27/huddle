# ADR 0001: React Native + Expo instead of a PWA

- Status: accepted
- Date: 2026-12-18

## Context

Huddle's first users are a friend group that is entirely on Android. The plan calls for
home-screen widgets, haptics, actionable push notifications and a native "now playing"
module. The project also needs a clickable web demo for interviews, and has a zero budget.

## Decision

Build one TypeScript codebase with React Native and Expo (Expo Router):

- Android ships as an APK from the EAS Build free tier, sideloaded by friends.
- The same code exports a static web build (React Native Web) that GitHub Pages hosts.
- Native pieces Expo has no API for (Jetpack Glance widgets, a NotificationListenerService
  for now playing) are added through config plugins, keeping Continuous Native Generation.

## Consequences

- Real native feel without maintaining two apps.
- iOS stays possible later as a build and signing task ($99/year Apple account), not a rewrite.
- Some features are native-only; the web demo shows mock data for them (for example now playing).
- EAS free tier limits (15 Android builds a month) mean JS-only fixes ship over EAS Update.
