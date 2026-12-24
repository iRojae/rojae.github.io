# Math & Physics Tutoring | Rojae Mighty

Edit `public/index.html` for the tutoring site. Keep the personal site's root index.html and CNAME separate. The leading underscore excludes this directory from standard Jekyll builds. Keep it if the personal site uses GitHub Pages with Jekyll.

## Preview the portfolio and tutoring page together

Run the following from the tutoring folder to preview the current public homepage with both tutoring links. This uses the public HTML as input and keeps the original homepage unchanged.

```sh
curl -fsSL https://rojaemighty.com/ | node preview.mjs --portfolio
```

The printed localhost URL opens the portfolio. The navigation link before Contact and the link below “Let’s Connect” both open `/tutoring/`. The name and portfolio links return to the home page. The request form and calendar still use the simulated dashboard at `/dashboard`. Gallery images, the project video and CV use the public site. Running `node preview.mjs` alone still opens the standalone tutoring preview.

## Cloudflare Pages Git integration

The site is unpublished. Connect iRojae/rojae.github.io only at launch. The first Pages deployment is publicly accessible even with noindex. Use the following settings so Pages loads wrangler.toml from the tutoring folder.

| Setting | Value |
| --- | --- |
| Project name | `rojae-tutoring` |
| Production branch | main |
| Framework preset | None |
| Root directory | `_tutoring` |
| Build command | `exit 0` |
| Build output directory | `public` |

Publish only the output directory. In Pages, add tutoring.rojaemighty.com as a custom domain and configure its CNAME at the current DNS provider. Leave the portfolio and iCloud Mail DNS records unchanged. At launch, link both the portfolio menu and contact footer directly to https://tutoring.rojaemighty.com/. The /tutoring/ path is simulated in the combined local preview.

## Cloudflare testing

Both D1 databases have been initialized with schema.sql. The BOOKINGS binding in wrangler.toml selects rojae-tutoring-preview for branch previews and rojae-tutoring-bookings for production. Both environments have submissions disabled. Database IDs are identifiers. Never commit tokens, passwords or the review key.

To test the Pages Worker from this directory using a local D1 copy, run the following. These commands require Node and npm and do not publish anything.

```sh
npm run preview:cloudflare
```

The local Pages server has a read-only calendar. Use the Node preview below for simulated approvals.

## Booking requests

Run `node preview.mjs` from this directory with Node 24 or newer. The local link uses an in-memory demo calendar and simulated approvals. Run `node check.mjs` to test booking and approval using synthetic contacts and an in-memory database.

The [Pages worker](https://developers.cloudflare.com/pages/functions/advanced-mode/) serves the calendar API from `public/_worker.js`. A static file server alone shows an email link. Before accepting real requests on Cloudflare Pages, set up the following.

1. Confirm the production D1 binding matches wrangler.toml. Keep the default preview binding separate.
2. At launch, create REVIEW_KEY as an encrypted production secret in Pages using at least 32 random characters. Keep its value out of Git. Remove the noindex preview tag and retain the automatically hidden preview notice element from public/index.html and set only the production PREVIEW value to "false" in wrangler.toml. Keep the default value "true" for local and branch builds.
3. Check the availability windows in `freeTimes`, including Wednesday exceptions. Times are New York minutes from midnight, with starts every 15 minutes from tomorrow through the next 60 days. The schedule stops after May 31, 2027. Review the next term before updating the schedule and extending `SCHEDULE_THROUGH` (YYYY-MM-DD). No external calendar is synced.
4. Redeploy, check `/review` with your key and test a request before sharing. For a local preview the review page is locked. Production displays only availability to visitors. Contact details and session goals are stored in D1. Limit database access and remove records when no longer needed.
5. Check `/review` for pending requests. Approval blocks the agreed time. Pending requests do not reserve slots. Use Reply by email to arrange the rate, meeting place, and confirmation. Automatic mail is disabled until explicitly configured below. Calendar invitations remain simulated. To cancel a confirmed booking, change its status to declined in D1 and notify the family.

Insert extra conflicts, travel buffers or holidays in the private D1 `blocks` table. For example, to block 2–3 pm on an individual date, replace the date placeholder below and run this in the D1 console.

```sql
INSERT OR REPLACE INTO blocks(day,start,finish) VALUES ('YYYY-MM-DD',840,900);
```

The equation source is in `height.tex`. Its pre-rendered SVG in `public/images` requires no network connection.

## Updated local preview

The page is deliberately marked noindex. That flag keeps the student form in preview mode even when connected to a production API. Preview uses no email provider and does not store form data. For local testing run `node preview.mjs` and open the printed address. Use mock contact information and expand the sample acknowledgment after completing a request. The preview uses local memory only and does not contact the family or the tutor.

Before any future launch, review travel assumptions and rates, confirm library permissions, verify both travel and time conflict triggers, set up the production environment and test approval. Configure and test email delivery separately if desired. Remove the preview-specific noindex tag only once ready. The existing dashboard provides manual email replies. Weekly requests require approval for each visit. Optional parent recaps are requested in the session notes. No report or testimonial is sent or published automatically.

Travel assumptions are 30 minutes each way for Long Island trips outside Stony Brook and 90 minutes each way for NYC trips on Saturdays. Travel fees are quoted separately. Times include travel allowances inside available windows. The sample equations are rendered locally from formulas.tex.

## Tutor dashboard simulation

Run `node preview.mjs` and visit `/dashboard` on the printed loopback URL. The local preview now adds fictional student requests to the same in-memory SQLite database as the dashboard. Use fictional details only. All tabs on that port share demo state. Reset demo restores the original samples. Stopping the server discards all state. No account, remote requests, real invitations, Google Meet calls or mail delivery are involved.

Select Sarah Chen and choose Approve booking, then Simulate approval. View the simulated join URL, email and calendar attachment. The 24-hour and one-hour reminders appear in the mock outbox when due while the dashboard is active. Test triggers the reminder immediately. Rescheduling a pending request approves the new time. Rescheduling an approved visit replaces its preview link and queued reminders. Old outbox entries are history. Cancel a visit to release its slot. Estimates cover seven days including today, and omit pending and cancelled sessions and any travel fees.

Run `node demo/check.mjs` to exercise the simulated workflow. The preview dashboard assets live outside public and are served only by the localhost preview process. They are separate from the existing production review page. A live integration still requires provider setup, authentication, private credentials and a persistent delivery service.

## Booking email preview

Open the local dashboard and select a pending request to compare the tutor notification and family acknowledgment. The Outbox tab shows each message, sender and reply address. The preview only uses memory. Use fictional contact information. Run `npm test` for the offline tests, including simulated provider errors.

The shared templates use tutoring@rojaemighty.com for sending and receiving family replies. Replying to a new request alert addresses the person who submitted the request. Each weekly series has one alert and one acknowledgment. Each date gets its own decision. Personal notes, phone numbers and student goals stay in the dashboard.

### Future activation

The preview requires no external email account. At launch, if using Resend, verify the sending domain for tutoring@rojaemighty.com and add only the required sender verification and return-path records. Keep existing iCloud inbound MX records intact. Store a domain-restricted sending key as the encrypted production secret RESEND_API_KEY. Do not store any provider secrets in this folder.

Before enabling delivery, apply the updated schema.sql to production D1 to create mail_status, set up form abuse protection, and check the authenticated /review page. Only the exact custom hostname https://tutoring.rojaemighty.com with PREVIEW set to "false", EMAIL_MODE set to "resend" and the production key present can contact the provider. Retain the preview values everywhere else. Test with your own addresses before opening bookings to others.

Approval and decline send one decision per date. The provider accepting a message does not guarantee inbox delivery. Check /review for failures and follow up manually after checking the provider's activity log. There is no automatic retry. When Google Calendar is disconnected, arrange meeting links manually. Automatic reminders, rescheduling and cancellations are local simulations only.

## Online meetings

Students choose Online for lessons and consultations. The dashboard uses Google Meet with tutoring@rojaemighty.com as the intended organizer. The local demo creates fictional links under meet.google.invalid. They appear only after approval in the confirmation, calendar preview and reminders. Rescheduling generates a new sample link. Cancelling clears the active link and reminders. Use fictional booking details.

Both Pages environments use MEET_MODE="preview" and PREVIEW="true". No Google account is connected to the website in preview. Run npm test to exercise the Google Calendar requests with intercepted network calls, including organizer mismatch, pending conference creation and duplicate approvals.

For a future launch, enable the Google Calendar API and authorize the tutoring account for calendar.calendars.readonly and calendar.events.owned with offline access. Store GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN as server-side production secrets. Apply schema.sql to add meet_events before activation. Activate only on the production custom domain by setting MEET_MODE="google" and PREVIEW="false". Leave all preview settings unchanged. The worker checks the primary calendar ID and Meet support before inserting a private event.

Approving an online request in live mode sends a Google Calendar invitation to the submitted address. The separately configured email service includes the resulting link in its confirmation. If creation times out, check the organizer calendar and the private review page before manually sending a link. Calendar invitations are independent of the email service. Live rescheduling, cancellation and reminders still require manual handling in Google Calendar. No personal schoolwork or session notes are included in calendar events.

## Public rollout

The tutoring release can be deployed while the customer form stays in preview. Start with the Google OAuth homepage and legal URLs on the custom domain:

- https://tutoring.rojaemighty.com/
- https://tutoring.rojaemighty.com/privacy
- https://tutoring.rojaemighty.com/terms

Keep Cloudflare Pages linked to the portfolio repository with `_tutoring` as the root directory and `public` as the output directory. Add only the tutoring subdomain in Pages. The production and preview D1 databases include the booking, email status, and Meet event tables.

Before accepting bookings, configure a managed Turnstile widget for tutoring.rojaemighty.com. Put TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY in the production Pages environment. Keep TURNSTILE_SECRET_KEY and REVIEW_KEY encrypted. The worker verifies each submitted token with Cloudflare and checks its hostname and action. If the site is on a Pages preview hostname or either key is absent on the custom domain, booking writes stay disabled.

Complete Google branding and domain verification as required. After Google switches the OAuth app to In production, issue and verify a fresh token for tutoring@rojaemighty.com. Add the three Google secrets and the verified Resend sending key to the production environment. Check that the posted URLs resolve and that iCloud still handles incoming tutoring mail.

Test a request, approval, email delivery, and Meet invitation with an address you control. Keep the public calendar in preview until these tests pass. Confirm the published availability and the end-of-term calendar cutoff before sharing the homepage. To pause booking, redeploy with the production PREVIEW flag set to true.
