# ZED Consultant Assistant

An installable web app (PWA) that prepares ZED handholding documents (M1, M2, M3) for MSMEs.
Each document is written fresh for the company from a short profile, checked for repeated
sentences across companies, and stays under the consultant's control until finalized.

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
- ZED assistant chat on every screen, aware of the current MSME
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
3. `npm install` then `npm run dev`, open http://localhost:3000 and create your consultant account.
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
- Run the migrations in order: `0001_init.sql`, `0002_sector_docno.sql`, `0003_portal_entries.sql`, `0004_docno_pattern_subject.sql`, `0005_team_letterhead.sql`, `0006_project_insert_fix.sql`, `0007_admin.sql`.
- The first consultant to sign up becomes the admin. Admins open **Admin** in the header to see every MSME project, change roles, switch access off or on, and see AI usage. At least one active admin is always kept.
- M1 has no documents: consultants enter observations per parameter and the AI polishes them into portal text. Documents are generated for M2 and M3 only.

## Portal text (M1, M2, M3)

`/projects/[id]/portal/m1` writes what the consultant types into the ZED consultancy portal, field by field and in
portal order: for each requirement the Basic Diagnostic Study (conformance, gaps, remarks), Handholding Action Plan
(planned activities, estimated days, remarks) and Technology Intervention; plus meeting, training and closing remarks.
M2 and M3 write "Is proposed activity completed" and remarks from the M1 plan and the documents prepared.
Silver uses the portal's own 54-item numbering (`src/lib/zed/portal.ts`). Every field has a Copy button, and portal
text goes through the same cross-company uniqueness check as documents.
