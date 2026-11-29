<p align="center"><img src="web/mark.svg" width="72" alt="Keepr"></p>

# Uncle Keepr

**Your software bill says what you pay. It never says who uses it.**

Keepr is a personal agent that lives on its own [Fly.io Sprite](https://fly.io/sprites). It reads your team's software invoices, checks who actually used each tool in the last 30 days, watches what your AI calls cost, and hands you a cut list before the next renewal. It never cancels anything itself: it drafts the letters and a person sends them.

- **Live:** https://hacksgiving-b64rt.sprites.app (press *Ask Uncle Keepr to clear the table*, click any dish, or audit your own stack under *Bring your own table*)
- **Built for:** Fly.io Hacksgiving 2026

## What a run does (about 60 seconds)

1. **Box:** reads every invoice PDF in `Keepr/Bills`: tool, plan, seats, price, renewal date.
2. **GitHub and Slack connectors double as usage meters:** who committed, who posted, in the last 30 days.
3. **Plain-code audit** (no model involved, [`lib/audit.mjs`](lib/audit.mjs)): tools nobody used, paid seats nobody used, two tools doing one job, tools fading month by month, and anything renewing in the next 14 days.
4. **Apify** reads each tool's official pricing page live, so the cut list shows today's real plans.
5. **Ollama** runs an open model **inside the Sprite** (Qwen 2.5 7B) and writes the note. Your bills never leave the machine.
6. **Box** gets the report and one draft letter per cut (`Keepr/Reports`, `Keepr/Drafts`).
7. **Slack** gets the summary.
8. **Pinecone** remembers the month: one record per tool. That history is how Keepr sees a tool fading from 8 users to 3, and it powers *Ask Keepr*.

Last real run on the sample company: **$539/month of software, $4,059/year to cut**, 9 invoices read, 3 pricing pages read, 7 letters drafted.

## The AI bill

Keepr's Sprite also serves an **OpenAI-compatible meter** at `/v1/chat/completions`. Point an app's base URL at it and every call is forwarded to your real provider through the Sprites gateway (Groq and OpenServ are connected as Custom API connectors, so the keys stay in Fly), with model, tokens, cost and the prompt logged.

Keepr then re-runs a sample of each kind of call on cheaper candidates and only suggests a switch when the answers match on 90%+ of real calls **and** it really costs less:

| Job | Today | Best cheaper option | Same answer | Keepr says |
|---|---|---|---|---|
| Ticket triage (16 real calls) | gpt-oss-120b on Groq | gpt-oss-20b on Groq | 15 / 16 | **switch**, 60% less per call |
| Release notes (6 real calls) | gpt-6-luna on OpenServ | gpt-oss-20b on Groq | 3 / 6 | **keep**: the strong model earns its price |

A finding we didn't expect: at Fly's metered rate ($0.0385 per CPU-hour), running the open model on the Sprite's CPU costs about **65x more** per one-word job than Groq's hosted model. So Keepr uses the on-Sprite model for privacy (reading your bills), and tells you honestly when a hosted model is the cheaper choice.

## Why it needs its own computer

- **It remembers.** Usage history is months long, and a tool fading slowly is the waste nobody notices.
- **It wakes on time.** The Sprite sleeps (costs nothing beyond storage) and a daily ping ([`.github/workflows/wake.yml`](.github/workflows/wake.yml), [a real run](https://github.com/imprint-hash/uncle-keepr/actions/runs/46317788926)) wakes it to check every renewal in the next 14 days.
- **It keeps snapshots.** After each day's audit, Keepr freezes the whole Sprite as a checkpoint (`sprite-env checkpoints create`): the bills it read, the usage history, the AI meter log and the report. The page lists them as *Uncle's memory*, and any day can be restored with one command.
- **It sits on the network.** The AI meter is a real service other apps call.
- **It holds no secrets.** Every provider call goes through the Sprites gateway (`api.sprites.dev/v1/gateway/...`). Box, GitHub, Slack, Pinecone, Apify, Groq and OpenServ credentials never enter the Sprite.

## How it's tested

`npm test` runs **584 tests, 0 failing**: 40 written by hand (invoice PDFs written and read back, usage meters, AI answer matching, memory records, every audit rule and its edge cases, and the sample company landing on exactly the $4,059 the page shows) plus 544 generated property checks: every seat count from 1 to 12 against every usage level and four renewal dates, 120 random invoices round-tripped through PDF, and every pair of one-word labels in four spellings.

## Honest limits

- **Harbor & Pine is a sample company.** Its invoices are generated PDFs in a real Box account. **GitHub and Slack usage is measured live** from real accounts; the other tools' usage is a sample export, and the page tags every line **LIVE** or **SAMPLE**.
- **Draft only.** Keepr never cancels, removes seats or sends email.
- **Usage meters cover tools with a connector.** A tool with no usage signal is reported as *unmeasured*, never guessed.
- Fly also offers an **Era** connector (bank transactions), which would let Keepr find subscriptions straight from the company card. It isn't wired in here, because it needs a supported bank.

## Run it

```bash
npm test                     # 584 tests: 40 written + 544 generated cases (audit rules, invoices, AI answer matching)
./deploy.sh                  # copies to the Sprite and restarts the "keepr" service
```

On the Sprite: Ollama runs as a service (`ollama serve`, models `qwen2.5:7b`), Keepr as another (`node server.mjs`, port 8080). Connect Box, GitHub, Slack (bot), Pinecone and Apify in the Fly dashboard, plus Custom API connectors named `groq` and `serv`, all limited to Sprites named `hacksgiving*`.

| Path | |
|---|---|
| `server.mjs` | page, audit API, Ask Keepr, AI meter, daily wake |
| `lib/run.mjs` | one audit, start to finish |
| `lib/audit.mjs` | the rules; every number on the cut list comes from here |
| `lib/box.mjs`, `meters.mjs`, `memory.mjs`, `prices.mjs`, `aimeter.mjs` | Box, GitHub/Slack, Pinecone, Apify, AI meter |
| `lib/gateway.mjs` | every outside call goes through the Sprites gateway |

MIT licensed.

Food photos on the table: Wikimedia Commons, free licences, credited in [`web/food/CREDITS.md`](web/food/CREDITS.md).
