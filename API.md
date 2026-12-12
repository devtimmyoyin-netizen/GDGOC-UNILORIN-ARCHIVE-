# API contract (backend/frontend handoff)

Source of truth for the MVP (P0) API. It follows `Build Archive MVP: Pre-PRD`. Any change to this file must be communicated to the frontend developer immediately.

- Base URL (local): `http://localhost:3000`
- All endpoints are under `/api`.
- **No sign-in in the MVP.** Every endpoint is public. `POST /api/projects` is protected by rate limiting and a hidden honeypot field instead.
- Responses are JSON. Field names are `camelCase`.
- CORS is open to all origins in the MVP.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Server and database check |
| `GET` | `/api/projects` | List projects: search, sort, pagination |
| `GET` | `/api/projects/:id` | Project detail |
| `GET` | `/api/programmes` | Programme names already used, for form suggestions |
| `POST` | `/api/projects` | Create a project with its members and files |

---

## `GET /api/projects`

Query parameters (all optional):

| Param | Values | Default | Notes |
| --- | --- | --- | --- |
| `q` | text, max 100 chars | none | Case-insensitive "contains" match on project name, team name, programme, and member names |
| `sort` | `newest`, `name`, `team`, `year` | `newest` | `name` and `team` sort A to Z ignoring case |
| `order` | `asc`, `desc` | see below | Default is `desc` for `newest` and `year`, `asc` for `name` and `team` |
| `page` | integer, 1 or more | `1` | |
| `limit` | integer, 1 to 50 | `15` | |

Response `200`:

```json
{
  "data": [
    {
      "id": "bded6c86-559f-44a6-bac5-854e0948a68b",
      "name": "Test App",
      "teamName": "Team A",
      "programme": "Hackathon",
      "year": 2026,
      "coverImageUrl": "http://localhost:3000/uploads/covers/ce777ea7.png",
      "createdAt": "2026-12-07T22:25:29.184Z"
    }
  ],
  "page": 1,
  "limit": 15,
  "total": 1,
  "totalPages": 1
}
```

- **Empty state:** no matches returns `200` with `"data": []`, `"total": 0`, `"totalPages": 0`. Show "No projects match your search".
- A page beyond the last also returns `"data": []`.
- Invalid params (for example `sort=banana`) return `422`, see Errors.

## `GET /api/projects/:id`

`:id` is a UUID. Response `200`:

```json
{
  "id": "bded6c86-559f-44a6-bac5-854e0948a68b",
  "name": "Test App",
  "teamName": "Team A",
  "programme": "Hackathon",
  "year": 2026,
  "description": "A test project",
  "githubUrl": "https://github.com/owner/repo",
  "liveUrl": null,
  "appFileUrl": null,
  "coverImageUrl": "http://localhost:3000/uploads/covers/ce777ea7.png",
  "images": [],
  "members": [{ "fullName": "Ada Obi" }],
  "createdAt": "2026-12-07T22:25:29.184Z"
}
```

- `githubUrl`, `liveUrl`, `appFileUrl` are `null` when not provided. At least one of the three is always present.
- `images` is an array of 0 to 4 absolute URLs, in upload order. The cover is **not** included in it.
- `members` carries **names only**. Email, phone, and WhatsApp are never returned by any public endpoint.
- Unknown or malformed ids return `404`.

## `GET /api/programmes`

```json
{ "data": ["Hackathon", "Workshop"] }
```

Distinct programme names, case-insensitive, sorted A to Z. Use them as suggestions in the form. The programme field is still free text.

---

## `POST /api/projects`

Encoding: **`multipart/form-data`** (not JSON).

### Text fields

| Field | Required | Rules |
| --- | --- | --- |
| `name` | Yes | Max 100 characters |
| `teamName` | Yes | Max 100 characters |
| `programme` | Yes | Free text, max 100 characters |
| `year` | Yes | Integer from 2000 to 2100 |
| `description` | Yes | Max 500 characters |
| `githubUrl` | One of three | `https://github.com/<owner>/<repo>` |
| `liveUrl` | One of three | Valid `http` or `https` URL |
| `members` | Yes | **A JSON string**: array with 1 to 20 members, see below |
| `website` | Honeypot | **Hidden input, always sent empty.** See below |

Leading and trailing spaces are trimmed. Empty `githubUrl` or `liveUrl` fields are treated as not provided, so the frontend can send them blank.
The stored builder names are derived from each member's `fullName`; do not send a separate `builders` field.

### `members` (JSON string)

```json
[
  {
    "fullName": "Ada Obi",
    "email": "ada@example.com",
    "phone": "+2348012345678",
    "whatsapp": "+2348012345678",
    "role": "developer"
  }
]
```

| Key | Rules |
| --- | --- |
| `fullName` | Required, max 100 characters |
| `email` | Required, valid email, max 254 characters |
| `phone` | Required, 7 to 20 characters: digits, spaces, `-`, `(`, `)`, optional leading `+` |
| `whatsapp` | Same rules as `phone`. The "Same as phone" checkbox is frontend only: copy the value in |
| `role` | Required: `designer`, `developer`, or `team_lead` |

### File fields

| Field | Required | Rules |
| --- | --- | --- |
| `cover` | Yes | 1 file. JPG or PNG, max 5 MB |
| `images` | No | Repeat the field for each file. Up to 4. JPG or PNG, max 5 MB each |
| `appFile` | One of three | 1 file. Filename must end in `.apk` or `.zip`, content must be a ZIP archive, max 100 MB |

File type is checked by **content**, not by extension or `Content-Type`. A renamed `.txt` is rejected.

**One of three rule:** at least one of `githubUrl`, `liveUrl`, `appFile` must be provided.

### Honeypot

Add a text input named `website` that humans never see (hidden with CSS, `tabindex="-1"`, `autocomplete="off"`) and always send it. If it contains anything, the server returns a fake success (`201`, `{"id": null}`) and saves nothing. Never fill it from code.

### Frontend example

```js
const form = new FormData();
form.append('name', name);
form.append('teamName', teamName);
form.append('programme', programme);
form.append('year', String(year));
form.append('description', description);
if (githubUrl) form.append('githubUrl', githubUrl);
if (liveUrl) form.append('liveUrl', liveUrl);
form.append('members', JSON.stringify(members));
form.append('website', honeypotValue); // hidden input, normally ''
form.append('cover', coverFile);
extraImages.forEach((file) => form.append('images', file));
if (appFile) form.append('appFile', appFile);

// Do NOT set Content-Type yourself; the browser adds the multipart boundary.
const res = await fetch(`${API}/api/projects`, { method: 'POST', body: form });
```

### Response `201`

```json
{ "id": "bded6c86-559f-44a6-bac5-854e0948a68b" }
```

Redirect to the success page, and link to `/projects/:id`.

The project and its members are saved together or not at all. If anything fails, nothing is saved.

---

## Errors

Every error uses one envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields need attention",
    "fields": { "name": "Project name is required" }
  }
}
```

`fields` appears only for validation errors.

| Status | `code` | When |
| --- | --- | --- |
| `422` | `VALIDATION_ERROR` | Invalid input. **All** problems are returned together in `fields` |
| `413` | `LIMIT_FILE_SIZE` | A file is over the 100 MB upload cap |
| `400` | `LIMIT_UNEXPECTED_FILE` and other multer codes | Wrong file field name, or more than 4 `images` |
| `404` | `NOT_FOUND` | Unknown route, unknown project, or malformed id |
| `429` | `RATE_LIMITED` | More than 20 submissions per 15 minutes from one IP |
| `500` | `INTERNAL` | Unexpected server error |

### Field error keys

Show each message under the matching field.

| Key | Meaning |
| --- | --- |
| `name`, `teamName`, `programme`, `year`, `description` | Project fields |
| `githubUrl`, `liveUrl` | Link fields |
| `links` | None of GitHub link, live link, or app file was provided |
| `members` | No members, or the members JSON is unreadable |
| `members.0.email`, `members.1.role`, ... | A specific member row, by zero-based index |
| `cover` | Missing, over 5 MB, or not a JPG or PNG |
| `images.0`, `images.1`, ... | An extra image, by index among the images sent |
| `appFile` | Not an APK or ZIP |

Image and app file size limits: an image over 5 MB gives a `422` on its field. Any file over 100 MB never reaches validation: multer stops it with a `413`.

---

## Files

- Stored files are served from `/uploads/<key>`. The API always returns **full absolute URLs** (`coverImageUrl`, `images`, `appFileUrl`), so the frontend never builds them.
- URLs can change between environments (local, staging) because the base comes from the server's `PUBLIC_URL` setting. Never store them on the frontend.
- Images are ordered as uploaded. The cover is separate from `images`.

## Decisions recorded

| Question from the earlier draft | Decision |
| --- | --- |
| Request encoding | `multipart/form-data`, `members` as a JSON string |
| Identifiers | UUIDs |
| Pagination | `page` and `limit`, default 15, max 50, with `total` and `totalPages` |
| Sorting | `sort` and `order` |
| Error envelope | `{ "error": { "code", "message", "fields?" } }` |
| Authentication | None in the MVP |
| Programme and year | Programme is free text. Year is an integer |
| Image ordering | Upload order |

## Out of scope for the MVP

Editing submissions, sign-in, versions, admin pages, and an endpoint for organisers to read member contacts (currently done directly in the database).