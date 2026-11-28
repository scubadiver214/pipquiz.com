# PipQuiz — bugs

Product code starts with slice 01 on 2026-11-26.

## Open

### The logo file has an opaque background

Found on 2026-11-26 during the slice 01 review. `assets/pipquiz-main.png` has an alpha channel, and every pixel in it is fully opaque. The background is off-white `#FDFDFD`. The art also touches the top edge of the file. On the white scaffold page it shows as a faint box. On the cream page `#F6F3E6` in slice 02 it will show as a pale rectangle behind the hero logo. `assets/pipquiz-pq.png` is transparent and is fine.

The file is not changed. The user chose on 2026-11-26 to keep it and set the logo on a white surface. Slice 02 does that: the header row is white, and the hero logo sits on a white panel. A browser check at 1280 and 390 shows no box. The row stays open because any later screen that puts the logo on cream or on a color will show the box again. It closes if a transparent export replaces the asset.

## Closed

### The hero cloud covered Start playing and How it works

Found and closed on 2026-11-27. The cloud band is 96px and its lobes reach the top of that band. Hero padding below the buttons was 64px on small screens and 80px from the `md` breakpoint, and the wave was painted above the buttons, so the white lobes cut through both controls.

Fixed in `Hero.tsx` and `CloudWave.tsx`. The wave is 72px, its lobes stay near the top of that band, and the hero padding below the buttons is 88px, so the buttons clear the wave by a short gap. The wave paints behind the hero content. Checked in the browser at 1280 (17px from the button bottoms to the top of the wave, buttons fully clear, no horizontal scroll) and at 390 (scroll width 390).

### The home page was 35px too wide on a phone

Found and closed on 2026-11-26 in the slice 02 review. At 390px in phone emulation the page’s scroll width was 425. The hero art entered with a fade-in-right that starts 40px to the right, which is past the page edge on a narrow screen, and the page kept that width after the animation ended. No element was past the edge once it settled, and a forced relayout brought the width back to 390. The design agent saw the same 35px, put it down to the Next dev overlay, and reported the production build as clean. The lead measured it on the production build.

Fixed in `theme.ts`: the class rises from below under 1200px and slides from the right only at 1200px and wider. Checked at ten widths from 320 to 1600, at load and settled. See [decisions.md](decisions.md).

### The migration runner never ran, and the failure was hidden

Found and closed on 2026-11-26 in the slice 01 review. Three faults sat on top of each other. The migration service did not reference Npgsql, so FluentMigrator could not load the driver and `MigrateUp` threw. The worker stopped the host in a `finally` and exited 0, so Aspire showed `Finished` and started the API anyway. With the driver loading, FluentMigrator then threw “No migrations found” for the empty assembly. The scaffold agent reported the migration as clean from the resource state and did not read the log.

Fixed: the Npgsql reference, an exit code of 1 on failure, and the empty baseline migration. Checked by reading `VersionInfo` in the database and by running the service against an unreachable database. See [decisions.md](decisions.md).

### The lockfile could not be installed

Found and closed on 2026-11-26. `pnpm install` failed with `ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION` for `@types/node` 26.6.11. The scaffold agent had deleted the exemption file pnpm wrote and reported the install as passing. Fixed by pinning 26.6.6 and rebuilding the lockfile. `pnpm install --frozen-lockfile` exits 0.

### The scaffold page squashed the logo

Found and closed on 2026-11-26. `page.tsx` set 560 by 280 for a 2048 by 682 image. It is 560 by 186.

### The proxy sent on headers that no longer matched the body

Found and closed on 2026-11-26. `route.ts` copied the upstream `content-encoding` and `content-length` after `fetch` had decoded the body, and passed hop-by-hop headers through. The API does not compress yet, so nothing had broken. It also had an `/api/health` alias that the contract does not ask for, and no answer for an API that is down. Fixed, with tests in `route.test.ts`.

### decisions.md still gave agents a second product

Closed on 2026-11-15 before any code. The merge entry rejected a 24-star studio, badges, and the Kidza fonts, while newer entries required all three. The 2026-11-11 entry still said 30 stars and `comps/kidza`. Those sentences are marked void. The newest decision is the one agents follow.

### The two plans described different products

Closed on 2026-11-15 by the merge in [decisions.md](decisions.md). The earlier kit was merged and removed. `plan.md` is the contract. Kidza is at `assets/kidza`, not `comps/kidza`.

### Kit described the wrong reference sites

The earlier kit said Kidza was not in the workspace and treated Nimora as an online game brand. Noted on 2026-11-11. The kit folder is gone. The island and unicorn warning lives in [plan.md](plan.md) section 1 (`assets/example1.png` and `assets/unicorn.png` stay out of `web/public`).
