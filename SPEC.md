# Sujood Alarm — Web App Demo Spec

**Status:** built. See [README.md](README.md) to run and demo it.

**What this is:** an installable web app (added to iPhone home screen) that demos the
Sujood salah-alarm experience. It does not need to be a real alarm clock — it needs to
*look and feel* like one on camera and in a live hand-off demo.

---

## 1. Product summary

Four prayers — **Fajr / Dhuhr / Maghrib / Isha** — each supporting two accountability
flows:

- **Solo flow** — pray at home, prove it with a photo of your prayer mat (janamaz).
- **Jamaat flow** — go to the masjid, prove it by scanning on arrival.

The alarm is designed to be *hard to dismiss*: there is no snooze. Tapping the screen
only silences it for half a second before it comes back.

---

## 2. Screen-by-screen flow

### S0 — Home / next prayer (idle)

The screen the app rests on between alarms.

- Arabic name of the **next** prayer, small, centered, with the signature glow.
- Latin name beneath it.
- Countdown to that prayer (`03:41:12` style), or the clock time.
- Subtle ambient breathing glow — much dimmer than the ringing state.
- Gesture into the demo panel (see §4).

### S1 — Alarm ringing ⚠️ hero screen

This is the screen everything else is judged against. Near-black background, a single
warm radial bloom behind the Arabic name, everything else nearly invisible.

- **Arabic prayer name**, large, centered, glowing — `الفجر` / `الظهر` / `المغرب` / `العشاء`
- Latin name beneath, small, letter-spaced
- (Jamaat mode only) subtitle: `Fajr Jamaat` + `Head to the masjid`
- **`TAP TO RESPOND`** button — small, wide-tracked, low-opacity caps, floating well
  below center. This is the only real way forward.
- Alarm audio loops continuously.
- Haptic pulse on each audio cycle where supported.

**Behavior — tap anywhere (not the button):**
1. Audio cuts and the screen goes **fully black**, ~500 ms.
2. Glow + text pop back in and the audio restarts.

The blackout is instant/hard-cut; the return is a fast pop, not a slow fade — it should
feel like the alarm refusing to die, not like a UI transition. Unlimited repeats; no
snooze counter, no escape.

**Behavior — `TAP TO RESPOND`:** audio stops, advance to S2.

### S2 — Ready check

- Arabic name, small, at rest near the top third.
- `Are you ready to pray {Prayer}?`
- Primary button: **`I'm ready`**
- Jamaat variant: **`I'm heading to the masjid`**

### S3 — Wudu check *(solo flow only)*

- `Do you have wudu?`
- Primary: **`Yes, I have wudu`** → S4
- Secondary (ghost/outline): **`No, I need to make wudu`** → S4

Both answers get the same 5:00 timer — the question is a prompt, not a time
adjustment. Answering *no* only changes the copy on S4 to
`Make wudu, then get on your mat.`

### S4 — Countdown

- Arabic name, small, top.
- Caps label: **`GET ON YOUR MAT`** (solo) / **`HEAD TO THE MASJID AND SCAN WHEN YOU ARRIVE`** (jamaat)
- **Large glowing monospace countdown** — `4:59` / `29:59`. Tabular figures so digits
  don't jitter.
- Body copy: `You have 5 minutes. Take a photo of your prayer mat when you're ready.`
  Jamaat: `Acknowledging the alarm isn't enough — you still need to travel to the masjid and verify your arrival.`
- Primary button: **`Check in now`** / **`I've arrived — scan now`**
- Under 60s remaining: countdown shifts to a warning treatment and pulses.

### S5 — Check-in camera

- Caps header: **`PRAYER MAT CHECK-IN`** / **`MASJID CHECK-IN`**
- Live rear-camera viewfinder in a tall rounded frame, with **corner brackets** in the
  brand accent.
- Footer caption inside the frame: `FRAME YOUR PRAYER MAT`
- Shutter: full-width primary button (and/or tap the frame).
- Capture freezes the frame, flashes, holds ~800 ms → S6.
- The photo stays on-device. Nothing is uploaded anywhere.

### S6 — Success

- Background swings from warm amber to **green**; large soft green bloom.
- Animated ring + checkmark drawing in.
- **`{Prayer} logged`**
- **`ALHAMDULILLAH`** in small caps beneath.
- Holds ~3 s, then returns to S0 with the next prayer queued.

### S7 — Missed *(timer expiry)*

If the countdown hits 0:00 without a check-in, the alarm **resumes ringing** and returns
to S1. There is no separate "missed" screen — the alarm simply starts over.

---

## 3. Branding

Sampled from the Sujood app icon and home screen.

| Role | Value |
|---|---|
| Blush gradient (app surfaces) | `#F3DDD1` → `#E9CBC8` → `#DEBFC8` → `#E9CEC4` |
| Logo gradient (from the artwork) | `#D68D8E` / `#C78595` / `#BD7BA7` / `#D79499` |
| Warm dark (alarm surfaces) | `#1D1614` → `#14100F` → `#090706` |
| Sage — completed | `#50694F` |
| Terracotta — in progress | `#D8855F` |
| Cocoa — text on light | `#2A1D1B` |

**The mark** is the real Sujood artwork — `assets/logo-source.png`, used directly rather
than redrawn. Every icon the app needs is derived from it by `tools/make_icons.py`, which
only resizes, and fills the rounded-off corners with the logo's own gradient for the
square variants iOS masks itself.

Its silhouette — a gabled mihrab arch, vertical sides rising to a peak, with a blunt
eight-point star inside — is reused twice more in the interface: as the next-prayer card
on the home screen, and as the check-in viewfinder. You frame the arch woven into your
prayer mat inside the arch from the app's own logo. That silhouette lives as one
`clipPath` in `index.html` (`#archClip`) plus a matching outline path on the viewfinder.

**The lockup** is the logo tile with `Sujood` set beneath it, the way an icon reads on a
home screen — 62px on the home screen, 54px on the alarm screens. It sits at the top of
every screen so anyone watching a demo can name the app. On the dark screens the mark
drops to 90% and the wordmark to 72% so it stays legible without competing with the bloom.

**Type.** *Amiri* for the Arabic — a classical naskh with enough contrast to hold a glow
at 150px. *Jost* for everything Latin — geometric, warm bowls, and it sets the
wide-tracked caps (`TAP TO RESPOND`, `GET ON YOUR MAT`) without looking like a system
font. Both from Google Fonts, cached by the service worker after first load.

**Light or dark.** Sujood's brand is light blush, but the alarm screens are warm dark:
Fajr is at 3:48am and a full-brightness blush screen is hostile at that hour, and the
dark backdrop is what makes the glow read on camera. So the *app* (home) is blush; the
*alarm flow* (ringing through logged) is warm dark. The success screen stays dark with a
sage bloom rather than flipping to light — it's the last beat of the alarm, and a
face-full of light there would undo the moment.

---

## 4. Prayer variants

Each prayer moves the bloom along the brand gradient in step with the sun, so the four
screens are distinct on camera while reading as one system.

| Prayer | Arabic | Glow |
|---|---|---|
| Fajr | `الفجر` | lavender dawn — `#F0DCFA` → `#BC8CC4` → `#6C528E` |
| Dhuhr | `الظهر` | brightest peach — `#FFE9D0` → `#DFAE9C` → `#C6827A` |
| Maghrib | `المغرب` | terracotta sunset — `#FFCEAC` → `#D8855F` → `#A64A56` |
| Isha | `العشاء` | deep violet night — `#D6C4EC` → `#9674B0` → `#56427C` |

---

## 5. Demo control panel (hidden)

Long-press the **sujood logo** for ~600 ms, from any screen — invisible to anyone
watching, and reachable mid-flow if you need to bail out.

- Pick prayer: Fajr / Dhuhr / Maghrib / Isha
- Pick flow: Solo / Jamaat
- Countdown length: real (5:00 / 30:00) or short (0:15) to film the whole loop in under
  a minute
- Ring the alarm: now, or in 5 / 10 / 30 seconds so you can set the phone down and let it
  go off on camera
- Jump directly to any screen
- Back to home

Arming the alarm from this panel is also what unlocks iOS audio (see §7).

Screens can also be deep-linked:
`?prayer=maghrib&flow=jamaat&speed=short&screen=count`

---

## 6. Technical approach

Single-page **static PWA** — no framework, no build step, no server.

```
index.html          markup + all screens
app.js              state machine, timers, audio, camera
styles.css          design tokens + screens
manifest.json       PWA manifest (standalone, portrait)
sw.js               service worker — offline cache so it works with no signal
assets/alarm.mp3    the alarm sound (50 s, loops)
assets/icon-*.png   home screen icons
tools/              icon generator, flow check
```

State machine over the screens above; each screen is a section toggled by a single
`state` value. Rationale: the whole thing is animation and timing, not data — a
framework would add a build step and buy nothing.

---

## 7. iOS constraints — read this part

These are real and will bite the demo if not planned for.

1. **The app cannot wake a locked phone.** No web app can. iOS gives web apps no
   background alarm scheduling. The alarm only fires with the app open and foregrounded.
   → This is why the demo panel's delayed fire exists; it's the reliable path.

2. **Audio needs a user tap first.** iOS won't let a page play sound until the user has
   interacted with it. The first touch anywhere primes the audio element silently, and
   arming the alarm from the demo panel always counts. Nothing to do on your side.

3. **The physical silent switch mutes it.** Ringer must be ON for the alarm to be heard.
   The demo panel says so, so nobody gets caught out.

4. **The screen will auto-lock** mid-countdown. The app holds a Wake Lock (iOS 16.4+)
   while the alarm rings, while the countdown runs, and during check-in.

5. **Camera needs HTTPS** and iOS 16.4+ for a home-screen web app. Falls back to the
   native camera picker automatically if `getUserMedia` is blocked, so the demo never
   dead-ends. Photos stay on the device.

6. **Must be served over HTTPS** for both the camera and home-screen install — `file://`
   and plain `http://` will not work on the phone. Deploy to Vercel or Netlify (free,
   ~2 min). Local `localhost` works for development only.

7. **Long-press needs `-webkit-touch-callout: none`**, or iOS raises its own copy/share
   menu over the logo instead of opening the demo panel.

---

## 8. Still open

- **Deploy target** — Vercel, Netlify, or somewhere you already own? Nothing is deployed
  yet; it runs locally.
- **Prayer times are hard-coded** to the Seattle times from your screenshot
  (`SCHEDULE` in `app.js`). Fine for a demo; swap in a real calculation if you ever want
  the home screen to be true anywhere else.
- **The Hijri date is not shown** on the home screen — I left it out rather than risk
  displaying a wrong date.
