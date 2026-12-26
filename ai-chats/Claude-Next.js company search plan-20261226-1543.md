# Next.js company search plan

**Created:** 12/24/2026 12:55:56  
**Updated:** 12/25/2026 9:59:46  
**Exported:** 12/26/2026 15:43:23  
**Link:** [https://claude.ai/chat/cda1bea6-0bb4-3ad3-84bc-b36af211d7e3?artifact=454cbcd6-7cbf-4647-a343-c782348790ce](https://claude.ai/chat/cda1bea6-0bb4-3ad3-84bc-b36af211d7e3?artifact=454cbcd6-7cbf-4647-a343-c782348790ce)  

## User:

> 12/24/2026 12:55:56

Company search
Thank you for applying to FileSure. This is your take-home project: one task, about 3 hours.
FileSure (filesure.in) holds the official records of every Indian company and LLP: master data, directors, financials, filings and the original MCA documents. A small team builds it with the best AI tools available.
Use AI. We expect it. Claude, ChatGPT, Cursor, Copilot, anything you like. We are not testing whether you can work without AI. We are testing how well you work with it: how you prompt it, how you check it, and what you make with it.
There is one task. It takes about 3 hours. Send everything from the [Send your work](https://careers.filesure.in/project/send) tab by Saturday, 26 December at 11:59 pm India time.
The task: build a company search
People rarely type a company’s name the way it’s registered. Build a search page over our list of 600 made-up companies that finds the right one anyway. It should:

* Find companies by name, old name or company number, even with a spelling mistake
* Show enough to tell two similar companies apart
* Filter by state and status
* Make it clear when nothing matches, and what to try next

[Download the company list (CSV)](https://careers.filesure.in/public/data/companies.csv)
Then put the page online on any free host (GitHub Pages, Vercel, Netlify, …).
Design counts as much as the code. Design it as if it were going live on filesure.in tomorrow, for CAs, lawyers and business owners. We will judge:

* How clear and pleasant it is to use, the first time, with no instructions
* Layout, typography, spacing and colour
* How it looks and works on a phone as well as on a laptop
* What it shows when the input is empty, wrong, or very long

What to send

1. Live link to the page. It must open for anyone, without signing in.
2. Code repository. A public GitHub link, with all your code pushed.
3. Your full AI chats. Every conversation you had with AI for this task, unedited. We read them to see how you prompt. For Claude.ai or ChatGPT, share links to the chats. For Claude Code, Cursor or another editor, export the chat history, put the files in your repository and link to that folder.
4. A video, 10 minutes or less, with your screen, face and voice. Show the page working, explain one design decision you are proud of, walk through the code, and show at least one place the AI got something wrong and how you caught it.

Without the AI chats and the video, the project is not reviewed.
The next round: live, with your AI tools
If we shortlist you, we meet for 30 minutes on a video call. You share your screen, and we ask you to change something in your own page, live, using whatever AI tools you like, while you talk us through it.
What we look at

* Does it work? We’ll search for misspelt names, old names and near-twins.
* Is it well designed? Would a first-time visitor understand it and enjoy it?
* How do you prompt? Clear asks, good context, steering the AI when it goes wrong, not just accepting its first answer.
* Do you understand what you built? Can you explain it simply?

Now you have to plan how should I understand what's the task above. Break the task above, and I will be making this project in Next.js. And now you have to give me the name of libraries and how should I can make it. Also, give me a prompt to generate this with my anti-gravity, and what checks should I have to do before submitting this, and what are the key requirements of this particular project or task given to me. Basically, you have to explain me first what I have to do, then libraries which we will be using. I will open the links and check is there a better option and connect it with you, and then we brainstorm over it, and then we decide libraries and setup in Next.js, and then we build with my anti-gravity prompt. So create me an artifact or something other HTML to understand whole this in simpler words.

## Assistant:

> 12/24/2026 12:57:44

> Checking the take-home rules on sharing chats.
>
> - Checking the take-home rules on sharing chats.
> - **Done**

I'll start by reading the actual company list and checking the current library options, then put the whole plan into one simple page for you.

> - Loaded tools
> - Couldn't read the page
> - Added a task
> - Added a task
> - Added a task
> - Added a task
> - Checking whether the company list link is allowed.
> - Searched the web
> - Searched the web
> - Searched the web
> - Searched the web
> - Searched the web
> - claude-artifacts: List types
> - Checking whether the fetch was refused; no CSV yet.
> - Read a page
> - Searched the web
> - Searched the web
> - Searched the web
> - Searched the web
> - Searched the web
> - claude-artifacts: Guide
> - claude-artifacts: Guide
> - Searching for Antigravity's chat export options.
> - Searched the web
> - Searched the web
> - Writing the deployment checklist.
> - Created a file
> - Ran a command
> - Read a file
> - **Done**

The plan page is written and looks right at phone width, so I'm publishing it now. Heads-up: I couldn't open the CSV link, so please attach the file when you can.

> Preparing the closing summary and next steps.
>
> - claude-artifacts: Publish files
> - Preparing the closing summary and next steps.
> - **Done**

I've created a one-page plan in simple words. It covers the task, the libraries with links, the Next.js setup, four Antigravity prompts to send one at a time, and a checklist for before you submit.

**In one line:** build a fast, clear search page that finds the right company among 600 even when the name is misspelt, then send the live link, code, AI chats and video by **Saturday 26 December, 11:59 pm IST**.

**My suggested libraries:** Next.js, Tailwind, a few shadcn/ui components, Papa Parse, nuqs, Vitest and Vercel. For search I'd start with Fuse.js and compare it with MiniSearch on the same test queries. One Fuse.js setting to watch is `ignoreLocation`, because by default a word sitting far into the text can go unmatched.

Three things to do first:
1. **Attach `companies.csv` here.** I couldn't open the download link, so I haven't seen the columns or data yet.
2. **Test chat export in Antigravity before you build.** Some users have found that clicking Export produces no file and no error, and you have to submit your chats.
3. **Include this chat in your submission**, since they ask for every AI conversation about the task.

Then open the library links and tell me what you'd change. We'll settle the libraries and rewrite the prompts around your real data.

## User:

> 12/24/2026 22:52:04

can we do it using vector db or embeddings

## Assistant:

> 12/24/2026 22:52:14

> Weighing where embeddings fail on names, numbers and typos.
>
> - Weighing where embeddings fail on names, numbers and typos.
> - **Done**

Yes, you can, but I wouldn't use it as the main search for this task.

**Embeddings match meaning, and your task is mostly about spelling.** An embedding knows that "solar power" and "renewable energy" are related. A company search needs to know that "Relaince" means "Reliance", which fuzzy matching is built for.

Where embeddings would struggle here:

- **Company numbers:** they need exact or partial matching. "Similar meaning" makes no sense for an ID.
- **Near-twins:** "Sharma Technologies" and "Sharma Tech Solutions" can look almost the same to a model, and these are what the reviewers will test.
- **Explaining results:** "Matched old name" is clear to a user. A similarity score of 0.82 isn't.
- **Extra setup:** you either call an embedding API from a server, with a key to protect, or make the browser download a model that can be tens of MB.

And with 600 companies you don't need a vector database at all. Even if you used embeddings, you could compare them in a plain array.

**Where they would help** is a search like "solar company in Pune", where the words aren't in the name. The task doesn't ask for that, and it only works if the data says what each company does.

**If you like the vector idea**, try character trigrams. You break each name into 3-letter pieces ("rel", "eli", "lia") and compare how many two names share. It handles many typos, needs no model or server, and you can explain it in a minute.

So my advice is to keep cleaning rules, number matching and Fuse.js. In your video, you could say: "I considered embeddings, but people here search by name and number, not by meaning." For millions of companies, I'd look at a proper search engine or Postgres trigram search first.

## User:

> 12/24/2026 22:58:47

ok stick to your artifact create me a tree to understad structure and build promt for antigravity and ill paste csv in the so also make it as ill use swarn multi agents toi build it fast so assign task as pers agents i want lesser file no extra components

## Assistant:

> 12/24/2026 22:59:43

> Deciding how the CSV reaches the project.
>
> - Deciding how the CSV reaches the project.
> - **Done**

I'll trim the plan to fewer files and add the tree and agent tasks. First, a quick check on how Antigravity runs several agents now.

> Summarizing the edits to the tree, swarm prompt and CSV handling.
>
> - Searched the web
> - Planning the agent roles and how they split the files.
> - Ran a command
> - Read a file
> - Tightening the tree's column spacing.
> - claude-artifacts: Publish files
> - Summarizing the edits to the tree, swarm prompt and CSV handling.
> - **Done**

I've updated the page with a file tree, fewer libraries and one swarm prompt that gives each agent its own files.

| Agent | Job | Files |
|---|---|---|
| Lead | Reads the CSV, fixes the shared types, waits for your OK | `README.md` |
| A | Search logic | `search.ts` |
| B | Tests | `search.test.ts` |
| C | Interface | `layout.tsx`, `page.tsx`, `search-ui.tsx`, `globals.css` |
| D | Review only | none |

I removed shadcn/ui, nuqs and Lucide, so the only libraries you add are Fuse.js, Papa Parse and Vitest.

**Drag `companies.csv` into the `data` folder rather than pasting it into the prompt.** Pasting 600 rows clutters the chats you have to submit, and an agent rewriting them could change some.

When the lead stops after reading the CSV, paste its report here and we'll check the plan before the other agents start. Read the finished code yourself too, because the next round asks you to change it live.

## User:

> 12/25/2026 8:40:40

problem i found 
pagination shpould be added as after 10 when click next it should as data only render 10 
debounce seraching add debouncing

## Assistant:

> 12/25/2026 8:41:01

> - Reviewing the fix prompt for the pagination and debounce changes.
> - Ran a command
> - claude-artifacts: Publish files
> - **Done**

Paste this into Antigravity to add both. I also added it to the page, updated the build prompt and added two checks.

```text
Two changes, only in src/app/search-ui.tsx. No new files or libraries.

1. Pagination: render only 10 results per page. Add Previous and Next buttons and a line like "11–20 of 134". Disable Previous on the first page and Next on the last. Hide the buttons when there is one page. Keep the page in the URL (?page=2). Reset to page 1 inside the query and filter change handlers, not in an effect, so a shared ?page=3 link still opens page 3. Invalid page means 1, too large means the last page. After Next or Previous, scroll to the top of the results.

2. Debounce: keep the typed text in its own state so the input never lags. Run the search and update the URL 250 ms after typing stops, using useEffect with setTimeout and clearTimeout. Filters and page buttons act at once. Do not show "no results" while waiting.

Run tests and build and show me the real output. Then explain both changes in simple words.
```

Then try these yourself:
- Go to page 3 and refresh. You should stay on page 3.
- While on page 3, type a new name. You should go back to page 1.
- Type quickly. The letters should appear at once, and the results should change after you pause.

**To explain it in your video or the live round:**
- **Pagination:** the search still checks all 600 companies, but the screen draws only 10.
- **Debounce:** the page waits for a short pause in typing before searching, so results don't jump on every letter.

## User:

> 12/25/2026 8:49:43

create me a your check list how to test the project before submitting it take sample data "Chandika Textiles Private Limited" name how should i test it

## Assistant:

> 12/25/2026 8:50:16

> - Choosing test cases for the name search.
> - Ran a command
> - Checking how LLPIN lengths are validated.
> - claude-artifacts: Publish files
> - **Done**

I've added a test list for this company to the page. Open its row in the CSV first and note its number, old name, state and status.

| Type this | Pass if |
|---|---|
| `Chandika Textiles Private Limited` | It's the first result |
| `chandika textiles pvt. ltd.` | Still first |
| `Chand` | It appears on page 1 |
| `Chandka Textiles` | Found despite the missing letter |
| `Chnadika Textiles` | Found despite swapped letters |
| `Chandhika Textile` | Found despite the spelling variation |
| `ChandikaTextiles` | Found without the space |
| `Textiles Chandika` | Good if found |
| `qzxv plmk` | "No results" with a next step |

Then check these:
- **Number:** try it in full, in small letters with spaces, partially, and with one digit wrong.
- **Old name:** it should find the company and say the old name matched. If this company has none, use one that does.
- **Filters:** its own state should keep it visible. Another state should say a match is hidden.
- **Near-twins:** search `Chandika` and check you can tell similar companies apart without guessing.
- **Page and phone:** refresh, open the copied link in a private window, and repeat a few searches on your phone.

**My build prompt missed something.** The task asks for search to work despite spelling mistakes, including by company number, but I only asked for full and partial number matches. If the wrong-digit test fails, send the "number fix" prompt on the page. You can also use it in your video as a real example of an AI mistake.

Paste this company's CSV row here and I'll give you the exact number and filter values to type.

## User:

> 12/25/2026 8:58:01

current Pipeline architecture give me create graph how serch going through and all

## Assistant:

> 12/25/2026 8:58:24

> Laying out the load and search stages of the search flow.
>
> - Choosing between diagram formats.
> - Tool: mcp__visualize__read_me
> - Laying out the load and search stages of the search flow.
> - **Done**

This is how a search should travel through the planned build. I haven't seen your code yet, and the drawing follows.

> - Created a visual
> - **Done**

Take `Chnadika Textiles` as an example. After the pause, it's cleaned to `chnadika textiles`. It isn't a number, and the exact, starts-with and contains checks all miss because of the swapped letters. Fuse.js should then find `Chandika Textiles` as a close match.

State and status changes skip the debounce and apply at once. The one-wrong-character number match is only there if you sent the number fix prompt.

To draw what your code really does, I'd need `search.ts` and `search-ui.tsx`, so paste them here once the agents finish.

Want me to put this on a Whiteboard?

## User:

> 12/25/2026 8:59:35

no library is being used in the number case

## Assistant:

> 12/25/2026 8:59:42

> Weighing exact matching against a one-character-off search.
>
> - Weighing exact matching against a one-character-off search.
> - **Done**

Yes, that's on purpose. A company number is an ID, so plain string comparison does the job:

- **Exact:** `===`
- **Partial:** `includes()`
- **One mistake:** a small function of your own

Fuse.js is for names, where "close enough" makes sense. On numbers it could rank a different company's similar-looking number as a match, and many numbers share the same state code, year and type letters.

This is the function for one wrong, missing, extra or swapped character:

```ts
function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;

  if (a.length === b.length) {
    const wrong = a.slice(i + 1) === b.slice(i + 1);
    const swapped =
      a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
    return wrong || swapped;
  }

  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.slice(i) === long.slice(i + 1); // one missing or extra
}
```

Clean both numbers first (capital letters, no spaces or hyphens). Use this only when exact and partial find nothing and the query is nearly a full number, and label the result "close match".

In your video you could say: "Names get fuzzy search, but numbers get strict rules, because a wrong company is worse than no result."

## User:

> 12/25/2026 9:02:08

use libary as are being narrowed through this as in between values are missing it wont be working it will work only when you delete from the end from your logic use lobrary give me libarry ill give you what to use

## Assistant:

> 12/25/2026 9:02:26

> Weighing fuzzysort, Fuse.js and the other library options.
>
> - Checking the claim about missing middle characters.
> - Searched the web
> - Weighing fuzzysort, Fuse.js and the other library options.
> - **Done**

You're right. `includes()` works if you cut the number from the start or the end, but fails when characters are missing in the middle. My one-mistake function only covers a single missing character.

Here are your library options:

- **Fuse.js** (already installed): copes with missing, wrong and extra characters. Its strictness is set by `threshold`, and a loose value will show wrong companies.
- **[fuzzysort](https://npmjs.com/package/fuzzysort)**: good when characters are missing in the middle. Don't count on it for wrong or swapped ones, since the old typo option is gone.
- **[uFuzzy](https://github.com/leeoniya/uFuzzy)**: by default, your characters have to appear in order. You also have to raise its `intraIns` setting to allow gaps, so it takes more tuning.
- **[fastest-levenshtein](https://github.com/ka-weihe/fastest-levenshtein)**: counts the changes between two strings. It suits a nearly complete number, not a short fragment with gaps.

**I'd pick Fuse.js**, because it needs nothing new and covers the most mistakes. I'd start with `threshold: 0.2` and `ignoreLocation: true`, which on a 21-character number should allow about four errors. Keep exact and partial matches on top, and label Fuse results "close match".

This replaces what I said earlier about strict rules for numbers, so don't use that line in your video.

Which one do you want? I'll then write the Antigravity prompt for it.

## User:

> 12/25/2026 9:03:24

will fuse work on numnbers

## Assistant:

> 12/25/2026 9:03:43

> Checking how the fuzzy matcher handles long identifiers.
>
> - Checking how the fuzzy matcher handles long identifiers.
> - **Done**

I'll test it on a made-up number instead of guessing.

> Weighing the threshold and the two ranking caveats.
>
> - Ran a command
> - Weighing the threshold and the two ranking caveats.
> - **Done**

Yes. Fuse.js treats a company number as ordinary text. I tested version 7.5.0 on five made-up numbers, including near-identical ones:

| What was typed | At 0.2 | At 0.25 |
|---|---|---|
| One wrong digit | Found | Found |
| Two digits missing in the middle | Found | Found |
| Four missing in the middle | **Not found** | Found |
| Two separate gaps | Found | Found |
| Nonsense | No results | No results |

So use `0.25`. I was wrong earlier that `0.2` would allow about four errors.

**One catch:** when I swapped two digits, a different, near-identical number ranked above the right one. Fuse alone isn't enough, so keep this order:

1. Exact match
2. Partial match with `includes()`
3. One mistake with `oneEditApart()`, which puts that swapped case right
4. Fuse.js for everything else, labelled "close match"

```ts
const numberFuse = new Fuse(companies, {
  keys: ["number"], // use your CSV's column name
  threshold: 0.25,
  ignoreLocation: true,
});
```

Here is the prompt for Antigravity:

```text
In src/lib/search.ts, for company numbers: clean the query and numbers (capitals, no spaces or hyphens). Rank exact, then partial, then one wrong/missing/extra/swapped character, then a separate Fuse.js search (threshold 0.25, ignoreLocation true) for queries of 8 or more characters. Label the last two "close". Add tests for digits missing in the middle and for two near-identical numbers with swapped digits. Run them and show the real output.
```

The swapped-digit result is a good "mistake I caught" for your video, once you've reproduced it with your own data.

## User:

> 12/25/2026 9:04:15

ok prompt  to use in the numbers as well

## Assistant:

> 12/25/2026 9:04:29

> - Settling whether the prompt should cover names too.
> - Ran a command
> - claude-artifacts: Publish files
> - **Done**

Here's the prompt for the numbers. I've also put it on the page and updated the main build prompt to match.

```text
Change only src/lib/search.ts and search.test.ts. No new files or libraries.

Company numbers: read the CSV first and confirm the number column and formats. Clean the query and the numbers (capital letters, no spaces or hyphens). Treat the query as a number if it has no spaces after cleaning and has at least 4 digits.

Rank in this order, without duplicates:
1. exact
2. partial (includes)
3. one wrong, missing, extra or swapped character (small function, only for nearly full numbers)
4. a separate Fuse.js instance on the number field, threshold 0.25, ignoreLocation true, only for 8 or more characters
Label 3 and 4 as "close match", never as exact. If nothing matches as a number, run the name search, so names containing digits still work. Filters still apply.

Add tests with real CSV rows: full, partial, small letters with spaces, one wrong digit, digits missing in the middle, two near-identical numbers with swapped digits, nonsense. Do not weaken a test to make it pass. Run them and show the real output, then explain the ranking in simple words.
```

After it runs, type one real number from your CSV with a few middle digits removed. The right company should appear, marked as a close match.

Powered by Claude Exporter (https://www.ai-chat-exporter.net)
