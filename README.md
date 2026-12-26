# EYOCODE Studio

**One destination, four geometric codes.** Paste a URL, choose a drawing, and export black-and-white vector artwork with a stable resolver link.

![Node 24](https://img.shields.io/badge/Node.js-24-295a39) ![Next 16](https://img.shields.io/badge/Next.js-16-171717) ![License MIT](https://img.shields.io/badge/license-MIT-f45123)

![EYOCODE Studio showing the destination field, four geometries and a Phyllotaxis preview](docs/studio.png)

[Quick start](#quick-start) · [How it works](#how-it-works) · [Hosting](docs/hostinger.md) · [Contributing](CONTRIBUTING.md) · [Known limitations](docs/validation.md)

## Quick start

Use Node 24 and npm from this repository's root. With nvm installed, run the following.

```sh
nvm install
nvm use
npm ci
npm run dev
```

Open [the studio](http://127.0.0.1:3100). Enter `https://example.org/`, choose a style, then select **Generate EYOCODE**. Use **Open resolver** to check the destination. Stop the server with Ctrl+C before switching to a production build.

- **Phyllotaxis, Rose, Hypotrochoid and Fibonacci** draw the same ID with different point arrangements.
- **Save** keeps up to 50 shortcuts in this browser. **Saved** reopens them. **Copy link** copies the resolver.
- **Download SVG** exports transparent artwork. **White BG** adds a white background. **HTML kit** includes examples for embedding the code.
- **Edit** changes the input for the next generation. Existing identifiers keep their original destination.

This project uses a custom binary format. Ordinary QR scanners cannot read these codes. Share the clickable resolver alongside the artwork. Test a public resolver before printing. Local kits point to your own machine.

## How it works

The Next.js App Router serves the UIkit interface and the API. React controls interactions. The server assigns a random EYO1 identifier with a checksum and persists a unique URL mapping using Node's SQLite driver. The renderer draws the packed data as a scalable SVG. A second request for the same normalized URL returns the existing identifier.

| Request | Result |
| --- | --- |
| POST /api/create | Send JSON with a url string. Returns eyocode, canonicalUrl and resolverPath. |
| GET /api/svg/:id?geometry=rose | SVG with geometry and resolver metadata. Size ranges from 128 to 4096. |
| GET /r/:id | Temporary redirect or 404 for unavailable codes |
| GET /api/health | Storage read check. Returns 200 or 503. |
| GET /api/render_debug/:id | Development diagnostics only |

```sh
curl -sS http://127.0.0.1:3100/api/create \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.org/"}'
```

### Data and privacy

No credentials or external database are required locally. Data lives in `apps/web/.data/studio.sqlite` by default. Set `EYOCODE_DATA_DIR` to an absolute persistent directory for deployment and `EYOCODE_ORIGIN` to the public HTTPS origin for SVG metadata. The database contains full destination URLs. Keep it out of Git. Avoid submitting private URLs. GitHub stores source code only.

### Project map

| Directory | Responsibility |
| --- | --- |
| apps/web | Studio, Guide, About, API routes and SQLite storage |
| packages/core | Identifier format, geometry registry, renderers and experimental decoding |
| apps/cli | Legacy ring renderer for visual experiments |
| tests | Isolated production lifecycle and restart tests |
| deploy | PM2 configuration and online SQLite backup |
| scripts | Geometry experiments and legacy tools |

## Check a release

```sh
npm run check
npm run geometry
npm run build
npm test
npm audit
npm start
```

The integration suite launches a disposable production server on port 3419. The production app listens on loopback port 3100. See [validation notes](docs/validation.md) for standalone core diagnostics and experimental scripts.

## Participate

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the review checklist. Report vulnerabilities privately using [SECURITY.md](SECURITY.md). [Publish a fork or independent copy](docs/github.md).

Released under the [MIT license](LICENSE). The interface uses [UIkit](https://getuikit.com/), [Lucide](https://lucide.dev/) and [Manrope](https://fontsource.org/fonts/manrope). Dependencies retain their respective licenses.
