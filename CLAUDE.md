# CLAUDE.md - indiekit-endpoint-readlater

## Package Overview

`@rmdes/indiekit-endpoint-readlater` is a "Read It Later" plugin for Indiekit. It keeps a list, which anyone can read, where you can save URLs from any context (microsub reader, activitypub reader, blogroll, podroll, listening, news) for later consumption.

**Package Name:** `@rmdes/indiekit-endpoint-readlater`
**Type:** ESM module
**Entry Point:** `index.js`

## Database

Use only Indiekit's Collection API (https://getindiekit.com/api/add-collection), so the plugin works on MongoDB and SQLite, and only the part the MongoDB driver shares, so it also works on 1.0.0-beta.32: no `distinct`, `$regex`, `$contains`, no `undefined` or `Date` in a document. `test/support/database.js` throws on all of these.

Indiekit opens the database after `init()`: declare indexes with `addCollection()`, never create them in `init()`.

### `readlater_items`

| Field | Type | Description |
|-------|------|-------------|
| `_id` | string | UUID, from `newId()`. Items saved before 1.1.0 have an ObjectId: pass any id from a request through `toId()` |
| `url` | string | Saved URL, http(s) only (unique index) |
| `title` | string | Display title |
| `source` | string | Origin context (microsub, activitypub, blogroll, podroll, listening, news, manual) |
| `savedAt` | string | ISO 8601 timestamp |

**Indexes:**
- `{ url: 1 }` unique — deduplication
- `{ savedAt: 1 }` — sort by date

## API Endpoints

The last three are public. The others require authentication.

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/readlater` | — | Admin page (HTML) |
| POST | `/readlater/save` | `{url, title, source}` | `{success, item, alreadySaved?}` |
| GET | `/readlater/bookmarklet` | `?url&title` | Saves, then shows a confirmation (HTML) |
| POST | `/readlater/delete` | `{id}` or `{url}` | `{success}` or `{error}` |
| GET | `/readlater/api/items` | `?sort&source&q` | `{items, total}` |
| GET | `/readlater/api/sources` | — | `{items}` |
| GET | `/readlater/feed.json` | `?limit` | JSON Feed |

## Integration with Other Plugins

Other plugins detect this plugin by checking `application.readlaterEndpoint`. If set, they render a save button. If not, no button appears.

## Key Files

- `index.js` — Plugin entry point, routes, init
- `lib/storage/items.js` — Storage operations
- `lib/storage/id.js` — `newId()` and `toId()`
- `lib/controllers/readlater.js` — Admin page, save and delete
- `lib/controllers/api.js` — Public data
- `views/readlater.njk` — Admin page template
- `assets/styles.css` — Admin page styles
- `locales/en.json` — English locale strings

## Date Handling

All dates stored as ISO 8601 strings (`new Date().toISOString()`). Templates use `| date("PPp")` filter for display.
