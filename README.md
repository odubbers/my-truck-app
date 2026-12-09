# My Truck — Addy & Alexis

## Per-girl pages (Dec 2026)

- `addelyn/` is Addy's page and `alexis/` is Alexis's page. Each opens as that girl only (no "who's playing" chooser). The root page keeps the chooser.
- Edit the files in the repo root, then run `sh sync-girl-pages.sh`. It copies the app into both folders and locks each copy to its girl (`<html data-driver="addy|lexie">`).
- Truck day is set once in `app.js` (`DELIVERY`, Fri Dec 11 2026, start of the day, Pacific time). Ages on the licence are in `people` in `app.js`.
- New styles for the Dec 9 changes are in `dec9.css`.


A near-black, phone-first pretend truck app for the red **24RAM1500 / iYofe licensed Ram 1500 RHO ride-on toy**. The application remains in `girls-ram-page/` and uses relative paths. Its controls are simulations — **this app does not connect to or operate the physical toy truck**.

## Running the app

Serve the existing repository root with any static server, for example:

```bash
python -m http.server 8080
```

Visit `http://localhost:8080/girls-ram-page/`. HTTPS/localhost is required for optional camera access and service-worker features. There are no build tools, packages, accounts, backend or API keys.

## App layout

The **entire application is one viewport high** (`100dvh`). There is a slim header, one active screen, and a persistent five-tab bar. The body and screens do not vertically scroll; extra information is opened inside accessible bottom sheets or dialogs.

| Tab | What it contains |
| --- | --- |
| **Garage** | A full-bleed showroom lit by a subtle spotlight. Drag left or right on the truck to rotate through all 16 original frames. Engine, lights, lock, doors and tailgate controls sit in a minimal dock. An information button opens the **Details** sheet with the original close-up photographs. **Key Fob** opens the adult-style fob in a bottom sheet with lock, unlock, remote-start and panic; horn and music controls are also there. |
| **Drive** | The original touch-and-hold/keyboard driving challenge, cones, speedometer, distance and seatbelt/start sequence; the game mechanics are unchanged. |
| **Fun** | The original rub-to-clean truck wash only. |
| **Academy** | Six control lessons, **Start, Lights, Doors, Seatbelt, Drive, Park**, with the existing optional spoken hints. Parking is reached from its Academy lesson; there is no Park tab. |
| **Licence** | The existing novelty Williams Lake Junior Driver's Licence, separate driver profiles, in-browser photo, PNG save, and an **Achievements** sheet. |

The truck viewer uses the existing `generated/spin-01` through `spin-16` files. Doors animate around to the driver-side view and crossfade to `generated/doors-open.png`; the tailgate animates to the back and crossfades to `generated/tailgate-down.png`. Returning closes and rotates the vehicle back to the prior angle. Headlight glow fades in and out, and lock/unlock flashes the truck lights. No original images were removed or replaced.

The previous Garage promo card, spec chips, close-up strip, standalone remote play area and seasonal scene choices are no longer present in the visible UI.

## Profiles and saved progress

Two independent profiles remain: **Addy** and **Alexis**. Progress and licence photos remain private to the current browser. The existing storage key **`my-truck-v2`** and per-profile fields are retained:

```json
{
  "addy": {"completed": [], "distance": 0, "parks": 0, "streak": 0, "unlockedAt": null, "photo": null},
  "lexie": {"completed": [], "distance": 0, "parks": 0, "streak": 0, "unlockedAt": null, "photo": null},
  "active": "addy",
  "soundOn": true
}
```

A once-only, backward-compatible root marker `academySchema: "six-controls-v1"` indicates that the old 12 lesson indices have been mapped to the new six. Previous completed lessons are credited where they correspond to a surviving control; already-earned licences remain unlocked. Distance, parking counts, streaks, photos and unlock dates are not reset. All new completion indices are 0–5.

## Source map

- `index.html` — five tabs, the internal parking lesson view, sheets and dialogs
- `styles.css` — original styles plus fixed-viewport showroom and mobile presentation overrides
- `app.js` — original Drive, Park, wash, licence and audio features; upgraded viewer transitions and six-step academy logic
- `generated/` — existing truck, 16-frame rotation, fob, door, tailgate and licence artwork, untouched
- `assets/` — existing photo reference collection, untouched
- `manifest.webmanifest`, `icon.svg`, `sw.js` — unchanged install/offline infrastructure
- `audio/RECORDING-GUIDE.md` — optional future recordings and filenames

## Sound

No MP3 audio files are shipped. The existing Web Audio generated cues play when no recording is installed. The header sound toggle and browser read-aloud lesson option are unchanged. The optional MP3 naming guide is still in `audio/RECORDING-GUIDE.md`.

## Testing checklist

1. Open the app on a 320–480 px phone viewport and in landscape; confirm the header, stage/game, and five tabs fit within the device height without a scrolling page.
2. Drag the truck through its sixteen angles; use left/right arrows while the truck is keyboard-focused.
3. Toggle Lights, Doors, Tailgate and Lock/Unlock repeatedly and confirm smooth transitions and feedback; operate the fob from its sheet.
4. Open Details, select a close-up, dismiss sheets by tapping outside, the close button, or swiping down on the grip.
5. Test Drive gas/brake/steering and the Park challenge through its Academy lesson, including touch-and-hold input.
6. Complete all six lessons on a new profile, confirm Licence unlock and PNG export, and choose/photograph a licence picture if desired.
7. Test an existing `my-truck-v2` profile with old progress, change profiles, reload, and verify no achievements, photos or distance values are lost.
8. Test offline reload after the app has been installed or visited online once.

The delivery chip refers to the **estimated Friday, December 11, 2026** arrival, not a guaranteed reveal time. Clearing browser/site data removes private local progress.
