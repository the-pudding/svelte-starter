# Svelte Starter

This [starter template](https://github.com/the-pudding/svelte-starter) aims to quickly scaffold a [SvelteKit](https://kit.svelte.dev/) project, designed around data-driven, visual stories at [The Pudding](https://pudding.cool).

### Notes

- _Do not use or reproduce The Pudding logos or fonts without written permission._
- _Please remove the [goatcounter analytics line](https://github.com/the-pudding/svelte-starter/blob/main/src/app.html#L9) ._
- _Prettier Formatting: Disable any text editor Prettier extensions to take advantage of the built-in rules._

### Features

- [ArchieML](http://archieml.org/) for micro-CMS powered by Google Docs and Sheets
- [Lucide Icons](https://lucide.dev/) for simple/easy svg icons
- [Style Dictionary](https://amzn.github.io/style-dictionary/) for CSS/JS style parity
- [Runed](https://runed.dev/docs) for svelte5 rune utilities
- CSV, JSON, and SVG imports
- SSR static-hosted builds by default

## Quickstart

#### From Scratch

- Click the green `Use this template` button above.
- Alternatively: `npx degit the-pudding/svelte-starter my-project`

#### Pre-existing Project

- clone the repo

#### Installation

- In your local repo run `pnpm install` or `npm install`

## Development

```bash
npm run dev
```

Change the script in `package.json` to `"dev": "svelte-kit dev --host"` to test on your local network on a different device.

## Deploy

Check out the `Makefile` for specific tasks.

### Staging (on Github)

```bash
npm run staging
```

### Production (on AWS for pudding.cool)

```bash
npm run prodution
```

### Manual

```bash
npm run build
```

This generates a directory called `build` with the statically rendered app.

### Password-Protected

To create a password-protected build:

Make sure you have a `.env` file in your root with a value of `PASSWORD=yourpassword`

```bash
make protect
```

Then run either `make github` or `make pudding`.

## Style

There are a few stylesheets included by default in `src/styles`. Refer to them in `app.css`, the place for applying global styles.

For variable parity in both CSS and JS, modify files in the `properties` folder using the [Style Dictionary](https://amzn.github.io/style-dictionary/) API.

Run `npm run style` to regenerate the style dictionary.

#### Some css utility classes in reset.css

- `.sr-only`: makes content invisible available for screen reader
- `.text-outline`: adds a psuedo stroke to text element

### Custom Fonts

For locally hosted fonts, simply add the font to the `static/assets` folder and include a reference in `src/styles/font.css`, making sure the url starts with `"assets/..."`.

## Google Docs and Sheets

`npm run gdoc` reads Docs and Sheets through the Google Docs and Sheets APIs and saves them as JSON. Docs keep their formatting (bold, italics, links), and Sheets keep typed values. It uses a Google service account made for this project, so files can stay private: they only need to be shared with that account.

**Contributors**

- Get this project's service account key file from Drive. Save it **outside the repo**, e.g. in `~/.config/pudding-google/`.
- Copy `.env.example` to `.env` and set `GOOGLE_APPLICATION_CREDENTIALS` to the key file's path.
- Share each Doc/Sheet with the project's service account email as Viewer. The email is the `client_email` in the key file, and the error message shows it if a file isn't shared.
  - Eg. Share with `pudding-freelancers@pudding-gdocs.iam.gserviceaccount.com` or `pudding-staff@pudding-gdocs.iam.gserviceaccount.com`
- Add the files to `google.config.js`. Grab each ID from the address bar, e.g. "...com/document/d/**1IiA5a5iCjbjOYvZVgPcjGzMy5PyfCzpPF-LnQdCdFI0**/edit". For a Sheet, include the tab's `gid` from the URL too. Files don't need "Anyone with the link" sharing.
  - Docs are parsed with ArchieML. Links, bold, italic and underline come through as HTML. To keep styling off ArchieML keys and markers like `[+body]`, set them in the **Consolas** font: Consolas text is never wrapped in HTML tags. Keys are camelCased (`hed-text` becomes `hedText`).
  - Sheets are saved as JSON: an array of objects keyed by the header row, with headers camelCased (`Start Date` becomes `startDate`). Numbers and booleans stay typed, and empty cells are `null`. A `.csv` filepath is saved as `.json` instead (e.g. `src/data/test.csv` becomes `src/data/test.json`). Extra options:
    - `dateColumns: ["Start Date"]` converts those columns to UNIX timestamps in milliseconds. Use the header as written or camelCased.
    - `hashKey: "id"` returns an object keyed by that column's values instead of an array.
    - `range: "A1:D20"` reads part of the tab.
    - `formatted: true` returns values as displayed in the sheet (e.g. `"$1,200"` instead of `1200`).
    - `type: "sheet"` fetches the first tab when there's no `gid`.
- Run `npm run gdoc` at any point (even in a new tab while the server is running) to fetch the latest from all Docs and Sheets.

**Pudding editors: setting up a project**

Needs [`gcloud`](https://cloud.google.com/sdk/docs/install), logged in with access to the `pudding-gdocs` Google Cloud project. To use a different project, set `PUDDING_GCP_PROJECT` or pass `--gcp-project <id>`.

- `npm run gdoc:setup -- create <project-name>` creates the service account and a key. Put the key in the password manager and share it with contributors.
- `npm run gdoc:setup -- rotate <project-name>` replaces the key, for example when a contributor leaves. The old key stops working.
- `npm run gdoc:setup -- delete <project-name>` removes the service account when the project wraps. This also frees up space under Google Cloud's limit of 100 service accounts per project.
- `npm run gdoc:setup -- list` lists the existing service accounts.
- `npm run gdoc:setup -- init` only needs to run once if setting up a new Google Cloud Project to turn on the Docs and Sheets APIs.

### Legacy plain-text fetch (`npm run gdoc-legacy`)

The previous workflow is still available. It downloads plain text through public export links, so Doc formatting is lost and files must be shared publicly. It reads the same `google.config.js`, but saves Sheets as CSV and doesn't camelCase keys or use the Sheet options above.

- Create a Google Doc or Sheet
- Click `Share` -> `Advanced` -> `Change...` -> `Anyone with this link`
- In the address bar, grab the ID - eg. "...com/document/d/**1IiA5a5iCjbjOYvZVgPcjGzMy5PyfCzpPF-LnQdCdFI0**/edit"
- paste in the ID above into `google.config.js`, and set the filepath to where you want the file saved
- If you want to do a Google Sheet, be sure to include the `gid` value in the url as well

Run `npm run gdoc-legacy` to fetch.

## Structural Overview

### Pages

The `src/routes` directory contains pages for your app. For a single-page app (most cases) you don't have to modify anything in here. `+page.svelte` represents the root page, think of it as the `index.html` file. It is prepopulated with a few things like metadata and font preloading. It also includes a reference to a blank slate component `src/components/Index.svelte`. This is the file you want to really start in for your app.

### Embedding Data

For smaller datasets, it is often great to embed the data into the HTML file. If you want to use data as-is, you can use normal import syntax (e.g., `import data from "$data/file.csv"`). If you are working with data but you want to preserve the original or clean/parse just what you need to use in the browser to optimize the front-end payload, you can load it via `+page.server.js`, do some work on it, and return just what you need. This is passed automatically to `+page.svelte` and accessible in any component with `getContext("data")`.

## Pre-loaded helpers

### Components

Located in `src/components`.

```js
// Usage
import Example from "$components/Example.svelte";
```

- `Footer.svelte`: Pudding recirculation and social links.
- `Header.svelte`: Pudding masthead.

### Helper Components

Located in `src/components/helpers`.

```js
// Usage
import Example from "$components/helpers/Example.svelte";
```

_Available_

- `Scrolly.svelte`: Scrollytelling.

_Need to migrate_

- `ButtonSet.svelte`: Accessible button group inputs.
- `Chunk.svelte`: Split text into smaller dom element chunks.
- `Countdown.svelte`: Countdown timer text.
- `DarkModeToggle.svelte`: A toggle button for dark mode.
- `Figure.svelte`: A barebones chart figure component to handle slots.
- `MotionToggle.svelte`: A toggle button to enable/disable front-end user motion preference.
- `Range.svelte`: Customizable range slider.
- `ShareLink.svelte`: Button to share link natively/copy to clipboard.
- `SortTable.svelte`: Sortable semantic table with customizable props.
- `Slider.svelte (and Slider.Slide.svelte)`: A slider widget, especially useful for swipe/slide stories.
- `Tap.svelte`: Edge-of-screen tapping library, designed to integrate with slider.
- `Tip.svelte`: Button that links to Strip payment link.
- `Toggle.svelte`: Accessible toggle inputs.

### Headless Components

[bits UI](https://www.bits-ui.com/docs/introduction) comes pre-installed. It is recommended to use these for any UI components.

### Layercake Chart Components

Starter templates for various chart types to be used with [LayerCake](https://layercake.graphics/). Located in `src/components/layercake`.

_Note:_ You must install the module `layercake` first.

```js
// Usage
import Example from "$components/layercake/Example.svelte";
```

### Actions

Located in `src/actions`.

```js
// Usage
import example from "$actions/action.js";
```

- `canTab.js`: enable/disable tabbing on child elements.
- `checkOverlap.js`: Label overlapping detection. Loops through selection of nodes and adds a class to the ones that are overlapping. Once one is hidden it ignores it.
- `focusTrap.js`: Enable a keyboard focus trap for modals and menus.
- `keepWithinBox.js`: Offsets and element left/right to stay within parent.
- `inView.js`: detect when an element enters or exits the viewport.
- `resize.js`: detect when an element is resized.

### Runes

These are located in `src/runes`. You can put custom ones in `src/runes/misc.js` or create unique files for more complex ones.

```js
import { example } from "$runes/misc/misc.js";
```

- `useWindowDimensions`: returns an object `{ width, height }` of the viewport dimensions. It is debounced for performance.
- `useClipboard`: copy content to clipboard.
- `useFetcher`: load async data from endpoints (local or external).
- `useWindowFocus`: determine if the window is in focus or not.

For more preset runes, use [runed](https://runed.dev/docs) which is preloaded.

### Utils

Located in `src/utils/`.

```js
// Usage
import example from "$utils/example.js";
```

- `checkScrollDir.js`: Gets the user's scroll direction ("up" or "down")
- `csvDownload.js`: Converts a flat array of data to CSV content ready to be used as an `href` value for download.
- `generateId.js`: Generate an alphanumeric id.
- `loadCsv.js`: Loads and parses a CSV file.
- `loadImage.js`: Loads an image.
- `loadJson.js`: Loads and parses a JSON file.
- `loadPixels.js`: Loads the pixel data of an image via an offscreen canvas.
- `localStorage.js`: Read and write to local storage.
- `mapToArray.js`: Convenience function to convert a map to an array.
- `move.js`: transform translate function shorthand.
- `transformSvg.js`: Custom transition lets you apply an svg transform property with the in/out svelte transition. Parameters (with defaults):
- `translate.js`: Convenience function for transform translate css.
- `urlParams.js`: Get and set url parameters.

## Tips

### Image asset paths

For `img` tags, use relative paths:

```html
<img src="assets/demo/test.jpg" />
```

or use `base` if on a sub route:

```html
<script>
	import { base } from "$app/paths";
</script>

<img src="{base}/assets/demo/test.jpg" />
```

For CSS background images, use absolute paths:

```css
background: url("/assets/demo/test.jpg");
```

View example code in the preloaded demo.
