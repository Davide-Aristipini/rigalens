# RigaLens website and GitHub Pages

The [English site](https://davide-aristipini.github.io/rigalens/) and [Italian site](https://davide-aristipini.github.io/rigalens/it/) publish the guides and examples as static HTML. Each page works without JavaScript. The sandbox under `app/` is a separate Angular application that requires JavaScript. It uses no hosted backend, owner API key, analytics script or external font request.

## Reproduce the site

Use the Node versions in `frontend/package.json`. Run the following in `frontend/`:

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run site:build
npm run site:test
npm run site:preview
```

Open [the loopback preview](http://127.0.0.1:4180/rigalens/) or [the Italian preview](http://127.0.0.1:4180/rigalens/it/). Stop it with Ctrl+C. `site:build` builds the Angular sandbox, assembles `dist/site/` and checks its contents. This preview is marked `noindex`. The preview server snapshots the build when it starts; restart it after rebuilding.

To reproduce the public artifact locally, run the Angular build first, then:

```sh
node site/build.mjs --public --url https://davide-aristipini.github.io/rigalens/
node site/audit.mjs --public --url https://davide-aristipini.github.io/rigalens/
node site/test.mjs --public
```

Verify the artifact from the repository root with `python tools/scan_build.py --dist frontend/dist/site-public`. Use the scanner version described in [privacy checks](../tools/README.md).

## Content and navigation

- `site/catalog.mjs` pairs pages by a stable identifier. English lives at the project root and Italian under `it/`. The underlying example snippets and review reports come from the Angular demo fixtures.
- `site/getting-started.mjs`, `site/guides.mjs` and `site/examples.mjs` supply the two languages. Each guide and example has a descriptive URL, original title, summary and links to related material. Add new translations together and update the page-count expectations in `site/audit.mjs`.
- `site/build.mjs` copies only the allowed browser assets, local fonts, notices and project artwork. It sets both capability markers to `local: false` and marks the site copy of the app for strictly allowlisted language, sample and mode selection. The hosted app never enables the companion, even when the preview runs on loopback.
- `site/audit.mjs` validates every page's canonical URL, reciprocal alternates, headings, linked assets, navigation, Open Graph and card metadata, JSON-LD and sitemap. `site/test.mjs` exercises the project prefix, responsive layout, keyboard access, no-JavaScript content, example handoff, privacy and the error page.

## Publishing

[The Pages workflow](../.github/workflows/pages.yml) is manual. It requires the public repository, `main`, the `PUBLIC_SITE_APPROVED` Actions variable set to `true`, and the explicit publish input. It reads the configured Pages URL. It never switches on hosting or changes repository visibility. Pushes and pull requests cannot deploy the site.

For a maintainer-approved update, review the target revision, confirm the normal checks, then use **Actions → Publish public site → Run workflow** on `main`. The build job scans the full Git history, tests the frontend, generates the website with the real HTTPS base, audits it and scans the complete output. Only `frontend/dist/site-public/` is uploaded for Pages. The deployment job has no checkout and uses the `github-pages` environment. Do not deploy the repository root, an API container, a local development build or the `dist/site/` preview.

After deployment, check the root, `it/`, the installation and usage guides, the 404 response, `app/local.json`, `sitemap.xml` and both social images. Confirm the GitHub repository homepage points to the same URL. Keep the free project site within [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## Search visibility

The [sitemap](https://davide-aristipini.github.io/rigalens/sitemap.xml) lists canonical HTML pages with `en`, `it` and `x-default` alternates. The Angular app and 404 document are `noindex, nofollow`; the sitemap omits them. No review data, snippets from users or credentials belong in a public URL. Generated articles include visible breadcrumbs and matching structured data. The homepage describes the application without invented reviews, usage statistics or ratings.

GitHub project sites live below the host root. Crawlers consult `/robots.txt` at the origin root, so a file under `/rigalens/` cannot control the entire host. The generated `robots.txt` is also suitable for a dedicated root deployment. Canonical and language links, crawlable navigation and a direct sitemap link work at the project subpath.

For indexing diagnostics, verify the project URL prefix with [Google Search Console](https://search.google.com/search-console/) and [Bing Webmaster Tools](https://www.bing.com/webmasters/), then submit the sitemap through those accounts. Use the actual verification file supplied by the service and review it before deployment. Check coverage, language selection and query impressions before expanding a guide. No webmaster account, tracking tag, credential or fabricated verification file is part of the build. Indexing and placement depend on the search engines.
