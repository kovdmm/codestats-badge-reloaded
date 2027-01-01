<p align="center">
  <img src="public/logo.svg" width="96" height="96" alt="Code::Stats Badge logo" />
</p>

# codestats-badge-reloaded

SVG cards, badges and activity graphs with your [Code::Stats](https://codestats.net) levels and XP. The project runs as Vercel functions.

Rebuilt from [NotTheRealWallyx/codestats-badge](https://github.com/NotTheRealWallyx/codestats-badge) (GPL-3.0), keeping its badge colors and URLs. The architecture, rendering and site follow [kovdmm/codewars-badge-reloaded](https://github.com/kovdmm/codewars-badge-reloaded).

## Examples

Replace `kovdmm` with your Code::Stats username, or build a link in the [editor](https://codestats-badge-reloaded.vercel.app/editor).

### Language card

![Code::Stats](https://codestats-badge-reloaded.vercel.app/api/card?user=kovdmm&limit=6)

```md
![Code::Stats](https://codestats-badge-reloaded.vercel.app/api/card?user=kovdmm&limit=6)
```

### Compact bar card

![Code::Stats](https://codestats-badge-reloaded.vercel.app/api/card?user=kovdmm&layout=compact-bar&limit=6)

```md
![Code::Stats](https://codestats-badge-reloaded.vercel.app/api/card?user=kovdmm&layout=compact-bar&limit=6)
```

### Compact card

![Code::Stats](https://codestats-badge-reloaded.vercel.app/api/card?user=kovdmm&compact=true)

```md
![Code::Stats](https://codestats-badge-reloaded.vercel.app/api/card?user=kovdmm&compact=true)
```

### Single badge

![TypeScript](https://codestats-badge-reloaded.vercel.app/api/badge?user=kovdmm&lang=typescript)

```md
![TypeScript](https://codestats-badge-reloaded.vercel.app/api/badge?user=kovdmm&lang=typescript)
```

### Flat badge

![Code::Stats](https://codestats-badge-reloaded.vercel.app/api/badge?user=kovdmm&height=20)

```md
![Code::Stats](https://codestats-badge-reloaded.vercel.app/api/badge?user=kovdmm&height=20)
```

### Language bar

![TypeScript](https://codestats-badge-reloaded.vercel.app/api/badge?user=kovdmm&lang=typescript&style=bar&width=846)

```md
![TypeScript](https://codestats-badge-reloaded.vercel.app/api/badge?user=kovdmm&lang=typescript&style=bar&width=846)
```

### Activity graph (example: kovdmm activity)

![Activity](public/activity-demo.svg)

```md
![Activity](https://codestats-badge-reloaded.vercel.app/api/activity?user=kovdmm)
```

## Parameters

| Parameter         | Endpoint            | Meaning                                                                                                                                                                                                                            |
| ----------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`            | all                 | Code::Stats username (required)                                                                                                                                                                                                    |
| `lang`            | card, badge         | one language, by name such as `typescript` or `C#` (case does not matter). Badge: its level (total if omitted). Card: only its row (ignores `limit`, not shown with `compact`)                                                     |
| `width`           | all                 | image width in pixels, 50-2000. A wider card, bar or activity graph is stretched with the same text size; a narrower one is scaled down. `846` fills a GitHub profile README. Default: card 495, activity 621, badge fits its text |
| `height`          | badge               | 16-60, default 28. `20` matches the usual flat badges. For this badge `width` widens the blocks and cannot be narrower than the text                                                                                               |
| `style`           | badge               | `bar` draws a strip: language, progress to the next level, current level and XP                                                                                                                                                    |
| `theme`           | card, activity, bar | `dark` (default), `light`, or `auto` to follow the viewer's dark/light setting                                                                                                                                                     |
| `borderless`      | card, activity, bar | `true` hides the border                                                                                                                                                                                                            |
| `limit`           | card                | languages shown, 1-30, default 6                                                                                                                                                                                                   |
| `layout`          | card                | `rows` (default), `grid` for two-column tiles, or `compact-bar` for one bar split by language XP with two columns of percentages (`limit` defaults to 6 and is capped at 10; shares are counted from the shown languages)          |
| `compact`         | card                | `true` shows the header only                                                                                                                                                                                                       |
| `showProgressBar` | card                | `false` hides the bars                                                                                                                                                                                                             |
| `color`           | activity            | `blue` (default), `green`, `purple`, `orange` or `red`: the color of the squares. Any other value gives blue                                                                                                                       |
| `weekStart`       | activity            | `monday` puts Sunday in the bottom row; weeks start on Sunday by default                                                                                                                                                           |

Errors (unknown user, Code::Stats down) are returned as an SVG badge with status 200, because GitHub's image proxy does not show images from failed responses.

### Legacy URLs

The endpoints of the original project keep working and are rewritten in `vercel.json`:

| Old                        | New             |
| -------------------------- | --------------- |
| `/api/code-stats`          | `/api/card`     |
| `/api/code-stats/badge`    | `/api/card`     |
| `/api/code-stats/activity` | `/api/activity` |

The activity graph now starts weeks on Sunday (`weekStart=monday` restores the old look), and `showLangXP` is no longer needed: every language row shows both its level and its XP.

## Local Development

```sh
pnpm install
pnpm dev # http://localhost:7998, set PORT to change it
pnpm run ci # format, lint, typecheck and tests
pnpm format # fix formatting
pnpm lint:fix # fix automatically fixable lint issues
```

## Layout

- `api/` - one Vercel function per image
- `lib/` - Code::Stats API client and SVG rendering
- `public/` - the site: landing page and editor

## Shared code

Drawing of the images, the page styles and the editor/landing scripts live in [badges-core](https://github.com/kovdmm/badges-core) and are installed from a Git tag (see `package.json`). Colors of this site are in `web/theme.css`; `pnpm build` writes `public/style.css`, `public/editor.js`, `public/landing.js` and `public/footer.js` (`pnpm dev` does it for you). The addresses are data attributes on `<body>` of the pages: `data-site-url`, `data-profile-url` (with `{user}`) and `data-source-url`; the editor's "Link to" list wraps the copied image in a link to this site, a profile, the data source or nothing. The links in the footer are in `public/index.html`; `footer.js` adds "Made by" to them. To work on both at once see the README of badges-core.
