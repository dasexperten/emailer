# SETUP_NOTES.md

Manual steps Aram needs to run after pushing this repo to GitHub.
None of these can be automated from inside the repository.

## 1. Create the logging Google Sheet

1. Open <https://sheets.new>.
2. Name it `Emailer — Audit Log`.
3. Copy the spreadsheet ID from the URL
   (`https://docs.google.com/spreadsheets/d/<THIS_PART>/edit`).

## 2. Create the Apps Script project and push code

```bash
npm i -g @google/clasp
clasp login
clasp create --type webapp --title "Emailer" --rootDir ./src
# clasp create writes a .clasp.json — keep it; it is gitignored.
clasp push
```

## 3. Deploy as web app

In the Apps Script UI (`clasp open`):

1. **Deploy → New deployment → Web app**.
2. Execute as: **Me (aram@...)**.
3. Who has access: **Anyone**.
4. Copy the deployment URL — that is the endpoint upstream agents will POST to.

## 4. Set Script Properties

Apps Script editor → **Project Settings → Script Properties → Add property**:

| Key                    | Value                                            |
| ---------------------- | ------------------------------------------------ |
| `LOG_SHEET_ID`         | spreadsheet ID from step 1                       |
| `DEFAULT_DRIVE_FOLDER` | folder name for generated Docs (e.g. `Emailer Reports`) |

## 5. Wire the my-skills submodule (later)

Once `github.com/dasexperten/my-skills` exists:

```bash
rm -rf skills
git submodule add https://github.com/dasexperten/my-skills.git skills
git mv .gitmodules.todo .gitmodules.archived   # or just delete it
git commit -m "Wire my-skills submodule"
```

After that, replace the mock body in `src/SkillsBridge.gs` with the real
dispatcher. The function signature stays the same.

## 6. Smoke-test the three scenarios

Replace `WEBAPP_URL` with the deployment URL from step 3.

### Scenario A — pre-made attachment

```bash
curl -L -X POST "$WEBAPP_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "task": "Send banner v3 to client",
    "recipient": "you@example.com",
    "subject": "Banner v3 — review please",
    "content_brief": "Final round of revisions on the spring campaign banner.",
    "attachment_link": "https://drive.google.com/file/d/PRE_MADE_ID/view"
  }'
```

### Scenario B — skill-generated content + Doc

```bash
curl -L -X POST "$WEBAPP_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "task": "Weekly tech digest for the team",
    "recipient": "you@example.com",
    "content_brief": "Summarize the three most important infra changes this week.",
    "skill_call": "technolog",
    "context": "Audience: senior engineers. Tone: terse, technical."
  }'
```

### Scenario C — reply inside an existing thread

```bash
curl -L -X POST "$WEBAPP_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "task": "Follow up with vendor on Q2 invoice",
    "content_brief": "Confirm we received the corrected invoice and ask for ETA on payment portal.",
    "thread_id": "REPLACE_WITH_REAL_THREAD_ID",
    "in_reply_to_message_id": "REPLACE_WITH_REAL_MESSAGE_ID"
  }'
```

> Note: `curl -L` is required because Apps Script web apps redirect through
> `script.googleusercontent.com`.

## 7. Verify

- Check the audit Sheet — one row per call.
- Open the returned `doc_link` for scenarios B/C-with-skill — Doc should
  have a cover heading, sections, and a footer.
- Open Gmail — for scenario C the reply must appear inside the original
  thread, not as a new conversation.
