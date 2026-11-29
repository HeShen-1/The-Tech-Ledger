# Model Releases dataset

The Releases archive is an in-repo, hand-curated dataset of **Model Releases** — one dated release event per entry, each backed by an official announcement. It is never scraped and never generated at render time. This file is the contract for anyone (agent or human) adding entries.

## 1. Files

One JSON array per calendar year, named after the year of the entries it holds:

```
content/releases/2022.json   # 2022-11 → 2022-12 (the ChatGPT era opens the archive)
content/releases/2023.json
content/releases/2024.json
content/releases/2025.json
content/releases/2026.json
```

- A file holds only entries whose `date` falls in that year. Validation rejects a mismatch.
- Entries are stored newest-first inside each file; the reader re-sorts the merged dataset, so the order is cosmetic but keep it sorted so diffs stay reviewable.
- UTF-8, two-space indentation, trailing newline. One entry per object.

## 2. Entry

```json
{
  "slug": "2023-03-14-openai-gpt-4",
  "date": "2023-03-14",
  "lab": "openai",
  "model": "GPT-4",
  "type": "multimodal",
  "openWeights": false,
  "officialUrl": "https://openai.com/index/gpt-4-research/",
  "note": {
    "zh": "首个在专业与学术基准上接近人类水平的大模型，可同时接受文字与图像输入。",
    "en": "The first model to approach human-level performance on professional and academic benchmarks, accepting both text and image input."
  }
}
```

| Field | Type | Rules |
|---|---|---|
| `slug` | string | `YYYY-MM-DD-<lab>-<model-slug>`, kebab-case ASCII, globally unique, stable forever. It is the entry's anchor id and search target. Never rename a published slug. |
| `date` | string | Announcement date, `YYYY-MM-DD`, a real calendar day, `>= 2022-11-01`. |
| `lab` | string | A lab `id` from `LABS` in `lib/releases/schema.ts`. Unknown ids are rejected. |
| `model` | string | Official model name as the lab writes it, e.g. `GPT-4o`, `Claude 3 Opus`, `Qwen2.5-72B`. |
| `type` | string | One of `llm`, `reasoning`, `multimodal`, `image`, `video`, `audio`, `code`, `embedding`. |
| `openWeights` | boolean | `true` only when the weights are actually downloadable. API-only or "available on request" is `false`. |
| `parameters` | string? | Omit unless the lab published the size. Start with a digit, carry a unit: `70B`, `8x7B MoE`, `671B (37B active)`. |
| `officialUrl` | string | The announcement itself: lab blog, newsroom, model card page or official docs post. Absolute `http(s)`. Not a search, listing, aggregator, Wikipedia, Hugging Face model card, or GitHub repo. |
| `note.zh` | string | One Chinese sentence, 12–180 characters, must contain Chinese. |
| `note.en` | string | One English sentence, 12–180 characters, must not contain Chinese. |

Notes state what the release *is* — size, modality, openness, the capability it introduced. No marketing adjectives, no speculation, no benchmark tables.

## 3. Enforcement

`lib/releases/schema.ts` is the single implementation of the rules above. The reader validates every file it loads, so a malformed entry fails `npm run build`; the tests validate the checked-in dataset and the failure paths:

```bash
npm run validate:releases   # validate the whole dataset and print a summary
npm test                    # schema, reader, grouping/filtering, real-dataset checks
```

Checks, all loud (no warning-only paths):

- file is a JSON array; every entry is an object;
- required fields non-empty; `date` is a real day in range; year file matches `date`;
- `lab` known; `type` known; `openWeights` boolean; `parameters` shape when present;
- `slug` shape, date prefix, lab prefix, unique across the whole dataset;
- `officialUrl` parses, is `http(s)`, and is not a known search/aggregator host or search URL;
- both notes present, right language, right length, no line breaks;
- the merged dataset is newest-first and groupable into year sections.

## 4. Curation policy

- One entry per `(lab, model, date)` release event. Follow-up posts about the same release are not new entries; a new model version is.
- Every tracked lab's major releases, global and Chinese, from **2022-11** onward. Minor point releases belong only when they introduce a new model family or a notable capability.
- Verify the link before adding the entry. If an announcement page later 404s, replace it with an official mirror — never with a search result.
- Adding a lab means adding it to `LABS` first, in the same change as the entry that needs it.
- The archive is append-only in spirit: never delete or renumber a published entry. Corrections to a note or URL are fine.
- **No announcement, no entry.** Some releases survive only as a post on the lab's WeChat official account or as a press article; those are omitted rather than backed by a product homepage, a model card or a search result. A lab can therefore stay in `LABS` while having no entry for a period — it simply does not appear in the filter until its first verifiable announcement lands. Omitting a release is a recorded decision, not a silent gap; note it in the PR that touches the dataset.
