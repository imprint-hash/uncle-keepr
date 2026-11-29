**Title:** Uncle Keepr: an agent on a Sprite that finds the software and AI your team pays for but nobody uses (Hacksgiving)

Your software bill tells you what you pay. It never tells you who actually uses it.

Uncle Keepr lives on one Sprite and audits a team's software spend like a Thanksgiving uncle audits the table:

- **Box** connector: reads every invoice PDF (tool, seats, price, renewal) and files the report plus one draft cancellation letter per cut back into Box.
- **GitHub and Slack** connectors double as **usage meters**: who committed, who posted, in the last 30 days.
- **Apify** reads each tool's real pricing page.
- **Pinecone** keeps every month, so a tool fading from 8 users to 3 shows up before you renew it.
- **Ollama** runs an open model **inside the Sprite** to write the note, so the bills never leave the machine.
- **Checkpoints**: after each day's audit the whole Sprite is frozen; any day can be restored with one command.
- The Sprite **sleeps** and a daily ping wakes it to check what renews in the next 14 days. Every provider call goes through the gateway; the Sprite holds no tokens.
- He also lives in **Slack**: ask `uncle how much is Figma costing us?` and he answers in the thread with the real numbers.
- And he meters your **AI bill**: Groq and OpenServ calls go through Keepr's meter, and he only suggests a cheaper model when real calls get the same answer (ticket triage: 15 of 16, 67% cheaper; release notes: 3 of 6, so keep).

He never cancels anything himself. He drafts the letters; you send them.

Sample studio: **$4,059 a year of leftovers, found in about a minute.** Or type in your own stack under *Bring your own table*.

- Live: https://hacksgiving-b64rt.sprites.app
- Code: https://github.com/imprint-hash/uncle-keepr (589 tests)
- Video: [link]

Happy Hacksgiving 🦃
