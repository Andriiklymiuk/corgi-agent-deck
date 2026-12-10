# Elgato Marketplace

Nothing here is automated and nothing needs a secret in this repo. The
release workflow produces the `.streamDeckPlugin`; a person uploads it at
https://maker.elgato.com. Elgato reviews every new product and every
version; they say to allow 4 to 10 working days, and they write from
maker@elgato.com.

## Once

1. **Organization.** Sign in at https://maker.elgato.com, create the
   organization and sign the Maker Agreement. The manifest's `Author` must
   be the organization's name: change one or the other until they match.
2. **Name.** "Corgi Agent Deck" must be free on the Marketplace. A name
   cannot be changed in the console afterwards (that takes an email to
   maker@elgato.com), so search for it first.

## Every version

1. Bump `version` in `package.json` and `Version` in the manifest, push
   `main`. CI tests, packs and attaches `com.andriiklymiuk.corgi-agent-deck.streamDeckPlugin`
   to the GitHub release. Locally: `npm run build && npm run pack`.
2. Maker Console → **Create product** (first time) or the product's
   **Versions** tab → new version.
3. **Files:** type *Stream Deck plugin*, upload the `.streamDeckPlugin`.
4. **Details:** description and links from `docs/store/listing.md`. Price: free.
5. **Media and release notes:** everything is in `docs/media/store/`.

   | Field | File | Size |
   |---|---|---|
   | Thumbnail | `mk2.png` | 1920×960 |
   | Gallery 1 | `demo.mp4` | 1920×1080, under 50 MB |
   | Gallery 2 | `states.png` | 1920×960 |
   | Gallery 3 | `talk.png` | 1920×960 |
   | Gallery 4 | `mini.png` | 1920×960 |
   | App icon | `icon-288.png` | 288×288 |

   A video in the gallery wants its own 1920×960 thumbnail: use `mk2.png`.
6. Submit. The status goes *Pending review*, then *Published* (or
   *Approved* when auto-publish was unticked, or *Rejected* with an email
   that says what to change).

## What the review checks, and where this plugin stands

- DRM: `SDKVersion` 3, `Software.MinimumVersion` 6.9 or higher, `@elgato/streamdeck` 2 or
  higher, packed with CLI 1.6 or newer. The plugin never reads its own
  manifest and never writes inside its folder (logs go where the SDK puts them).
- Between 2 and 30 actions: six.
- Action and category icons are white line drawings on a clear ground
  (`imgs/actions/*/icon.svg`, `imgs/plugin/category-icon.svg`). Keep new ones that way.
- A failed press calls `showAlert`.
- Settings save on change, no Save button, no donation links.
- The settings pages load `ui/sdpi-components.js` from the plugin, not from the network.
- **No `Nodejs.Debug` in the manifest.** Stream Deck passes its value to node as a flag: anything but
  `"enabled"` or `--inspect=…` makes node look for a script by that name and the plugin never starts.
- The plugin needs corgi on the Mac. The description says so in its last
  sentence; the listing says it first. A reviewer without corgi sees dim
  keys: the listing's note to the reviewer gives the install commands.
- They may ask for a film of a real device, since the gallery is drawn by
  `npm run showcase` and `npm run video` from the plugin's own key renderer.
