# How BFit Pulse works

## Data flow

```mermaid
flowchart TD
    A[UCLA BFit and Wooden facility pages] -->|Links public widget| B[Connect2 public count feed]
    B -->|Server fetch: selected facility| C[GET /api/ucla-counts]
    A -->|Published hours section| D[GET /api/hours]
    C <-->|Latest successful snapshot| E[(Cloudflare D1)]
    D <-->|Last verified schedule| E
    C --> F[React dashboard]
    D --> G[Pacific-time open/closed rules]
    G --> F
    F --> H[Mobile and desktop browser]
    F --> I[Swift Mac app: WKWebView]
    J[Optional signed-in observation] --> K[POST /api/pulse]
    K --> E
```

## Official counts

`web/lib/ucla-counts.ts` normalizes the public Connect2 feed to the selected facility, 803 (BFit) or 802 (Wooden) and validates zone IDs, count values, capacities, and source timestamps. The public widget URL contains a browser-visible account key; it is a public feed identifier, not a private account credential.

The count endpoint uses separate facility keys in a 15-second shared D1 cache. `web/lib/facilities.ts` defines source pages, widget links, areas, and filter groups. The browser checks every 15 seconds while visible and open, and checks again on focus. Ordinary provider changes generally appear within roughly 30 seconds plus network delay. This is polling, with no push subscription or guarantee about when source staff record counts.

Source timestamps and app check times are separate. The source omits a time zone, so the app interprets its times as `America/Los_Angeles` and explains that assumption. Data over 60 minutes old is labeled stale. Failures can show the last successful snapshot with its original timestamp and a warning; no generated or demonstration values replace missing data. An explicit example toggle renders a separate illustrative snapshot with a visible Not live label; it never overwrites the live snapshot or persists reports.

Server requests own their I/O. In-flight fetch promises are never shared across visitor requests. Fetch and response-body reads have deadlines, with bounded database access, so stalled requests can recover on later checks.

## Operating hours take priority

`web/lib/bfit-hours.ts` parses each facility’s official Hours section, applies explicit dated exceptions and break periods, and calculates current availability using Pacific time. The server caches hours for 15 minutes, the browser checks every five minutes and on focus, and a local clock handles opening/closing boundaries without waiting for an attendance refresh.

The attendance display follows this order:

1. Closed by the published schedule: hide attendance and show the next confirmed opening.
2. Hours unknown or conflicting: request confirmation and hide attendance.
3. Open, but the source count predates this opening period: wait for a new count.
4. A fresh source snapshot marks all areas closed: show the source's closure state.
5. Otherwise: show the reported numbers with their freshness labels.

The reviewed current fallback is December 2026 finals week and winter break, preserved in `web/data/winter-break-2026.json`. BFit’s undated Finals Week is anchored to December 7–13 from UCLA’s 2026 final exam calendar and published weekend closure. BFit closes December 14–January 3; UCLA says winter hours begin January 4 without posting opening times. Wooden is open 9 AM–5 PM December 14–22 and January 2–3, closed December 23–January 1. No January 4 weekly hours are inferred.

The old Fall 2026 snapshot remains a historical regression fixture, including its Thanksgiving weekday/date conflict. Unsupported season/year changes require review. The app never repeats old holiday dates annually or extends weekly hours outside their verified window.

Wooden’s official page says Collins Court is closed for the JWC Improvement Project, even though the provider can report it open. This notice is parsed into area closures and takes priority in the displayed snapshot. Collins is labeled closed and excluded from totals; the raw provider response remains unchanged. When the notice is removed from a successfully parsed page, the override is removed.

Hours responses use facility-specific versioned cache IDs to avoid inheriting an obsolete fall schedule. The active browser checks every five minutes; a shared 15-minute hours cache can make supported schedule edits take roughly 20 minutes plus network delay. The second-by-second Pacific clock handles already-known opening and closing boundaries immediately.

## Optional community observations

The BFit-only observation feature is secondary. It requires Sites sign-in, an on-site confirmation, and a server-enforced one-minute cooldown. Affiliation and location are not independently verified. Reports expire from display after 30 minutes and are pruned after 24 hours on the next successful write. Public responses omit user IDs. Observations never overwrite the official feed.

## Native Mac app

The Swift app in `macos/` wraps the hosted site in WKWebView. External links open in the system browser. Browser sign-in stays in the browser; its cookies are not copied into the app. The app has no separate gym database or offline count feed.

`macos/build.sh` compiles arm64 and x86_64 binaries, combines them, generates a native icon, and applies an ad hoc signature. Website changes require a reload, not a new binary. Changing the URL, toolbar, or other native behavior requires rebuilding. Developer ID signing and Apple notarization remain future distribution work.

## Sources and validation

- [UCLA BFit and Wooden facility pages and hours](https://recreation.ucla.edu/facilities/bfit)
- [UCLA Wooden facility page and hours](https://recreation.ucla.edu/facilities/jwc)
- [UCLA Recreation member services](https://recreation.ucla.edu/member-services)
- [UCLA annual academic calendar](https://registrar.ucla.edu/calendars/annual-academic-calendar)
- A captured official hours fixture and source lines are preserved in `web/tests/fixtures/` and `web/data/` for reproducible parser tests.

The suite covers count normalization, invalid source rows, Pacific DST offsets, timestamp validity, stale/future updates, timed-out connections and body reads, cache timeouts, midnight, weekday/weekend boundaries, holiday overrides, overnight hours, source conflicts and corrections, and pre-opening attendance suppression.

## Before an official campus launch

The [pilot proposal](UCLA-PILOT-PROPOSAL.md) describes a possible review with UCLA. Source semantics, provider expectations, timestamp interpretation, usability, accessibility, moderation, and branding would need agreement. This repository represents an independent working prototype, with no UCLA partnership or approval claimed.
