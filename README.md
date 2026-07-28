# Sujood — alarm demo

An installable web app that demos the Sujood salah-alarm experience: the alarm rings,
you can't snooze it, and you prove you prayed. Built to look right on camera and in a
live hand-off, not to be a real alarm clock. See [SPEC.md](SPEC.md) for the full design.

```
index.html      all seven screens
styles.css      design tokens + screens
app.js          state machine, audio, timers, camera
manifest.json   PWA manifest
sw.js           offline cache
assets/         alarm.mp3, logo-source.png, generated icons
tools/          icon generator, flow check
```

No build step, no dependencies.

## Live

**https://arriyanraza.github.io/sujood-alarm/**

Hosted on GitHub Pages from `main`. Pushing to `main` redeploys in about a minute.

## Run it locally

```sh
python3 -m http.server 8000
open http://localhost:8000
```

`localhost` counts as a secure origin, so the camera works in desktop Chrome/Safari.

## Put it on a phone

On the phone, open **https://arriyanraza.github.io/sujood-alarm/** in **Safari** →
Share → **Add to Home Screen**. Launch it from the home-screen icon, not from Safari —
that's what gives you the full-screen, no-browser-chrome look.

It has to be the HTTPS URL: the camera and "Add to Home Screen" both refuse to work
over `file://` or plain `http://`, so a `localhost` address won't do from another device.

### Shipping a change

```sh
git add -A && git commit -m "..." && git push
```

Pages rebuilds in about a minute. App code (HTML/CSS/JS) is served network-first by the
service worker, so a reload picks up the new build; if something looks stale, delete the
home-screen icon and re-add it.

## Running the demo

Long-press the **sujood logo** at the top of any screen for ~half a second to open the
demo controls. From there:

- **Prayer** — Fajr, Dhuhr, Maghrib or Isha. Each has its own glow.
- **Flow** — *Solo* (pray at home, photograph your mat) or *Jamaat* (go to the masjid).
- **Countdown length** — *Real* is 5:00 / 30:00. *Short* is 0:15, so you can film the
  whole loop in under a minute.
- **Ring the alarm** — now, or in 5/10/30 seconds so you can set the phone down and let
  it go off on camera.
- **Jump to a screen** — drop straight into any step.

You can also deep-link a screen, which is handy for pre-loading before you hand the
phone over:

```
?prayer=maghrib&flow=jamaat&speed=short&screen=count
```

`screen` accepts `home`, `ring`, `ready`, `wudu`, `count`, `capture`, `done`.

### Before you demo

- **Turn the ringer on.** The iPhone silent switch mutes web audio; there's no way
  around it from a web app.
- **Launch from the home-screen icon** so there's no Safari UI in shot.
- The app holds a wake lock while ringing and counting down, so the screen won't sleep
  mid-demo.

## Known limits

These are properties of the web platform, not bugs:

- **The alarm cannot wake a locked phone.** iOS gives web apps no background alarm
  scheduling. The alarm only fires with the app open and in the foreground — which is
  why the demo panel's delayed fire is the reliable path.
- **Audio needs one tap first.** iOS blocks sound until the page has seen a gesture.
  Arming the alarm from the demo panel counts, and the app primes the audio then.
- **The live camera needs iOS 16.4+.** If `getUserMedia` is blocked, the check-in
  button falls back to the native camera picker automatically. Photos never leave the
  device.

## Tools

```sh
python3 tools/make_icons.py     # regenerate every icon from assets/logo-source.png
```

`assets/logo-source.png` is the master artwork. Replace it and re-run the script to
update the home-screen icons and the in-app lockup together.

`tools/flowcheck.html` clicks through the whole flow in an iframe and reports pass/fail.
Open it over the local server (`http://localhost:8000/tools/flowcheck.html`) after
changing `app.js`.
