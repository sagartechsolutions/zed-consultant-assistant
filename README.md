# STS ZED Assistance

An installable web app (PWA, phone and computer) for ZED handholding consultancy.
M1 is a baseline report: consultant observations per parameter become polished portal text.
M2 and M3 documents are prepared one at a time (or as a queue you can pause and stop), each written
for the company from its profile, questionnaire answers and employee list, checked for repeated sentences
across companies, and kept under the consultant's control until finalized.

## Accounts and roles

- Nobody can sign up. The database refuses any account that the admin did not create
  (`handle_new_user` in `0008_accounts_msme_formats.sql`).
- **Main admin** (one account, `is_owner`): admin only, never a consultant. Everything, and the only one who can make or remove admins.
- **Admin**: sees every MSME, document and format; creates consultant and SME logins, resets passwords, switches logins off,
  imports companies from AE ZED in bulk and allots them, edits any saved format, downloads all documents
  (one ZIP, MSME / milestone / parameter) and a full data backup (Admin > Backup and downloads).
- **Consultant** and **SME**: the same access and functions, only the label differs. They work on the MSMEs they lead
  or are added to, and can finalize documents.
- A login can have an optional **login ID** (3 to 30 letters, numbers, `.`, `-`, `_`) to sign in with instead of the email.
  The `login-with-id` edge function (JWT check off) looks the ID up and checks the password with the auth server.
- Logins are created in **Admin > Logins** through the `admin-users` edge function (deployed with JWT check off;
  the function checks the caller itself). New logins get a temporary password and must set their own at first sign-in.
  Automatic emails need the edge function secrets `RESEND_API_KEY` and `MAIL_FROM`; without them the admin
  sends the details with the Copy, Email app or WhatsApp buttons.

## Saved formats and token saving

- When a document is approved, "Save as my format" keeps its look and structure (headings, table columns, order),
  never its company data (the company name becomes `{Company}`).
- Next time the same document type is prepared for another MSME: a fill-in form (checksheet, log, record) is copied
  with **no AI at all**; other documents follow the saved outline on the cheaper model; only documents with no
  saved format are written fresh on the main model.
- Formats can be shared with all consultants (**My formats** page).

## Offline

- Inputs (observations, questionnaire, employees, profile notes) are saved on the device when there is no internet
  and sent automatically when it is back (`src/lib/offline.ts`; the sidebar shows the sync state).
- Pages opened before still open offline (`public/sw.js`). AI needs internet.

## Print

- Every document is A4 with Word's Normal margins (2.54 cm), on screen, in print/PDF and in Word export.

## What works in this first version (Phase 1 MVP)

- Consultant login; one project per MSME
- Company profile by typing, voice (English or Marathi, converted to English) or uploading a profile PDF/photo
- AI summary of its understanding, which the consultant edits and confirms before any document is made
- Document catalogue for Silver and Gold (about 55 document types, mapped to the 20 ZED parameters and to M1/M2/M3)
- Folders: MSME > Milestone > Parameter > Document, plus an Archive folder
- Generate one or many documents per milestone, with length, extra instructions, and "adapt from an earlier company"
- Cross-company uniqueness check: repeated sentences are detected by hashing (no AI cost) and only those are rewritten
- 7 format styles, letterhead on/off; change format for one document or the whole project
- Organogram and process-flow drawings in 3 looks, editable position by position
- Edit in the app (block editor) or ask the AI to change a draft by text or voice
- Finalize = locked forever (enforced by the database, not only the screen). Drafts are "deleted" only after two confirmations and moved to Archive with a label; finalized documents can only be deactivated into Archive
- Export to Word (.docx) with document control header and page numbers; Print / Save as PDF from the browser
- STS ZED Assistance chat on every screen (streamed answers, English, Marathi or Hindi, voice), aware of the current MSME
- AI token use recorded per MSME

- Letterhead banner or logo upload per MSME (Format & style tab), used on screen, in print and in Word
- Team logins: the owner adds other consultants to an MSME by email (Team tab); members work on it, only the owner adds or removes people
- Download a whole milestone as one ZIP: Word files in one folder per parameter, plus the portal text as a Word file ("Final only" option too)
- Portal "Basic Information" KPI numbers per milestone, with the M1 baseline shown at M2/M3, calculated LTIFR/OTIF/renewable share, and Copy buttons. The numbers feed the portal remarks

- Import from AE ZED on the New MSME page: the consultant signs in with their AE ZED login, searches an MSME, and the form plus profile notes (AE ZED notes and visit work-done) are filled. AE ZED URL and publishable key are in `.env.production`.

## Token saving

- Fixed ZED knowledge and the company profile are sent as cached prompt blocks, so repeated documents for the same MSME pay for them once
- The AI returns structured blocks only; headers, tables, styles, document numbers and layout are added by the app
- The uniqueness check runs in the database; only flagged sentences go to the cheaper model for a rewrite
- English dictation is used as-is; only Marathi text is sent for translation
- Models are set by environment variables (`AI_MODEL_DRAFT`, `AI_MODEL_LIGHT`)

## Setup

1. Create a Supabase project. In the SQL editor, run `supabase/migrations/0001_init.sql`.
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL, publishable key and `ANTHROPIC_API_KEY`.
3. `npm install` then `npm run dev`. Accounts are created by the admin only (see Accounts and roles).
4. Deploy on Vercel (recommended, because document generation can take up to a few minutes per call):
   import the GitHub repo, add the same environment variables, deploy.

## Code map

| Path | What it does |
| --- | --- |
| `src/lib/zed/catalogue.ts` | ZED parameters and every document type, with what each must contain |
| `src/lib/zed/styles.ts` | The format styles |
| `src/lib/ai/knowledge.ts` | Fixed ZED knowledge and writing rules sent to the AI (cached) |
| `src/lib/ai/tasks.ts` | Understand company, generate, revise, rewrite, translate, Q&A |
| `src/lib/uniqueness.ts` | Sentence fingerprints for the no-repeat rule |
| `src/lib/export/docx.ts` | Word export |
| `src/lib/render/svg.ts` | Organogram and flow chart drawings |
| `supabase/migrations/0001_init.sql` | Tables, protection rules, row-level security |

## ZED knowledge in the app

- `src/lib/zed/catalogue.ts`: all 20 parameters with numbered requirements and the evidence assessors look for
  (from the QCI Gold training material), and about 100 document types numbered by requirement (e.g. 2.1.1 Cleaning SOP).
- `src/lib/zed/sectors.ts`: sector items from the official ZED guidance documents for NIC divisions 10–33.
  Set the sector on a project to steer documents towards what assessors in that sector check.
- Document numbers follow `PREFIX/ref/CODE`, e.g. `SE/3.2.1/HIRA`. Registers print landscape; High/Medium/Low cells are coloured.
- Run the migrations in order, `0001` to `0011`. Before `0008`, run
  `select set_config('app.owner_email', '<main admin email>', false);` in the same session to choose the main admin
  (otherwise the earliest admin becomes the main admin). Then deploy `supabase/functions/admin-users` and
  `supabase/functions/login-with-id`, both with the JWT check off.
- Hosting: Vercel, region `bom1` (Mumbai) in `vercel.json`, next to the Supabase project in ap-south-1.
- M1 has no documents: consultants enter observations per parameter and the AI polishes them into portal text. Documents are generated for M2 and M3 only.

## Portal text (M1, M2, M3)

`/projects/[id]/portal/m1` writes what the consultant types into the ZED consultancy portal, field by field and in
portal order: for each requirement the Basic Diagnostic Study (conformance, gaps, remarks), Handholding Action Plan
(planned activities, estimated days, remarks) and Technology Intervention; plus meeting, training and closing remarks.
M2 and M3 write "Is proposed activity completed" and remarks from the M1 plan and the documents prepared.
Silver uses the portal's own 54-item numbering (`src/lib/zed/portal.ts`). Every field has a Copy button, and portal
text goes through the same cross-company uniqueness check as documents.
