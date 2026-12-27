# ShiftWeave

A volunteer calls out before a campus show. Can the remaining crew keep all three posts staffed? See who could move, which commitments matter and what still needs a phone call.

Open **index.html** in a modern browser. Keep the four app files together. No setup, account, runtime dependencies, build step or remote service is needed. The app opens with fictional sample data.

## Try the example

1. Mark Alex absent. Only Drew is on standby, and Drew is trained for Backstage.
2. Choose **Find cover**. Holding the current crew in place gives 2 of 3. Moving Casey from Sound to Door and Blair from Backstage to Sound lets Drew cover Backstage. Now all 3 posts have a candidate.
3. Choose **Apply changes** to update the roster on this device. Check each move with the volunteer before relying on it.
4. Choose **Undo**, lock Sound, then **Find cover** again. Casey must stay put. Door remains open. Ask for another trained person.

## Run a shift

Use **Edit shift** to set the event, one common time block, up to 8 posts, up to 16 volunteer aliases, assignments and training. Mark absences on the board. Every post needs one person and every person may cover at most one post. An absent or untrained person never counts toward coverage. A lock preserves the original assignment, even if it leaves the post uncovered. Unlock it to allow changes.

A preview never changes the roster. A roster edit invalidates the preview. Apply updates the local plan only. Undo works until the next roster change. Print and Export use the current roster, so apply the changes you want first.

The app starts fresh on reload. **Save** stores a single roster in this browser. **Open** loads it, imports an exported JSON file or removes the saved copy. File storage can be unavailable in private browsing or after moving files. Use **Export** for a portable copy. Use aliases, keep exported files private and avoid local storage on shared machines. No logins, calendars, messages or acceptance tracking.

## How the search works

ShiftWeave first maximizes covered posts. Among equally complete plans, it maximizes the number of present, qualified incumbents who can stay where they are. A spare joining the shift does not count as moving an incumbent. Equally good solutions can differ. Direct cover uses the same search but fixes all valid incumbents.

Locked posts and their assigned people are reserved first. The search processes each remaining person once. A bit mask records which flexible posts are filled. For a given mask, all future people have the same options regardless of earlier choices, so keeping only the best incumbent count is sufficient. Each step reads a snapshot of the prior states to avoid giving a person two jobs. Eight posts give at most 256 masks. The model covers one time block. It does not model breaks, preferences, experience levels or travel time.

## Reproduce the checks

Run `node tests/solver.test.cjs` with Node.js 22. A separate enumerator tries each eligible person and the option of leaving a post open. It checks both coverage and disruption, including the direct baseline.

- 65,536 cases keep the sample assignments and vary all 4,096 training matrices, each single absence and four lock choices (none or one). The full plan improves coverage in 7,752 cases.
- 40,000 seeded cases use 2–5 posts and 3–7 people, with 2,000 cases per size pair. The full plan improves coverage in 3,698 cases.
- These are artificial checks. Neither percentage predicts how often a club will need swaps.

For browser tests, install Playwright in the test environment and have Google Chrome available. Run `node tests/ui.test.cjs`. The test uses isolated offline browser contexts, checks keyboard and simulated touch input, validates exports and print layout and intercepts the print command. No physical printer or mobile device is required.

## Credits

Solo College+ entry for Cosmo Hacks 2026. Codex assisted with the design, implementation, original SVG illustration, test cases, writing and demonstration. Claude challenged the comparison with direct cover, the treatment of locked posts and stale previews. All coverage decisions use the local algorithm. Playwright drives the optional browser test. The app uses system fonts.
