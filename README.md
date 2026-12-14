# Tales from the Field - WSC 2027 workshop platform

Live platform for the case workshop: participants check in, tables pick a case card, a leader writes the table's strategy, everyone answers a 1-10 scorecard, answers are coded with AI, tables vote, and the screen reveals what really happened.

| Page | Who | Language |
|---|---|---|
| `index.html` | Participants (QR on the screen, case cards `?c=7S` / `?c=7A`, leader cards `?l=7`) | English |
| `screen.html` | Projector (1920x1080, scales to any screen) | English |
| `mod.html` | Moderator, on a phone, password protected | Spanish / English |
| `demo.html` | Fixed simulation with fictitious people and sample cases. Never touches the database | Both |

## Stack
- GitHub Pages (static files, no build step). Vendor libraries are local in `assets/vendor`.
- Supabase project `WSC2027`: tables `event_state`, `cases`, `case_reveal`, `participants`, `tables_cfg`, `ratings`, `votes`, `mod_secret`. All writes go through database functions (`p_*` for participants, `mod_*` with the moderator password). Participants' job titles and the real case outcomes are never readable from the browser; outcomes are only returned in the reveal phase.
- Edge Function `code-responses` (source in `supabase/functions`) codes answers with the Claude API. It needs the secret `ANTHROPIC_API_KEY`. Without it, the moderator falls back to keyword coding.

## Cards
`python3 print/build_cards.py` creates `print/out/WSC2027_cartas_impresion.pdf` (A6 case cards and poker-size leader cards, 3 mm bleed, crop marks, Letter landscape) and the URL list for the NFC tags. Add the Adam Matthew cases to `CASES` in that script (and to the `cases` table) when they arrive.

## Table plan (each table gets one Sage card and one AM card)
| Table | Sage | AM |
|---|---|---|
| 1 | S1 | A2 |
| 2 | S2 | A1 |
| 3 | S1 | A1 |
| 4 | S2 | A2 |
| 5 | S2 | A1 |
| 6 | S1 | A2 |
| 7 | S2 | A2 |
| 8 | S1 | A1 |
| 9 | S1 | A2 |
| 10 | S2 | A1 |
| 11 | S2 | A2 |
| 12 | S1 | A1 |
