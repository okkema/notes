# notes

JupyterHub workspaces, pipelines, and hosting

## Workspaces

Workspaces are a collection of notebooks and other resources that share common dependencies. See the [documentation](./workspaces/README.md) for more details on creating new workspaces.

### Repositories

- [notes](https://github.com/okkema/notes) - Meta workspace for this repository, hosts the README

## Pipelines

Pipelines are run using GitHub Actions. Tags and releases are used to version actions for use in workspaces.

### Actions

- [publish-notebook](./.github/actions/publish-notebook/action.yaml) - Executes and publishes notebooks to hosting

### Workflows

- [issues](./.github/workflows/issues.yaml) - Adds new issues to default project
- [push-hosting](./.github/workflows/push-hosting.yaml) - Builds worker with [npm](./package.json) and runs [terraform](./terraform/) to deploy infrastructure
- [push-notebooks](./.github/workflows/push-notebooks.yaml) - Used by workspaces to publish notebooks

## Hosting

Rendered workspace notebooks are hosted using Cloudflare Workers, R2, and Zero Trust. Workspaces are responsible for rendering notebooks to HTML and uploading them to the correct location within the bucket. 

### Subdomains

- `public` - Publicly accessible notebooks
- `private` - Private notebooks accessible through Zero Trust

### DOI notes

`POST https://private.notes.okkema.org/doi/<doi>` forwards the DOI to the Google Cloud Function (`src/google/main.py`). The function downloads the open access PDF using Unpaywall, extracts page text with PyMuPDF (falling back to tesseract OCR when a page has no text layer), resolves metadata from Crossref, and writes `private/doi/<doi>.md` and `private/doi/<doi>.pdf` to R2. A 422 response means no open access PDF was found for that DOI.

To send a DOI from a phone, open `https://private.notes.okkema.org/share` in Chrome and install it as a PWA ("Add to Home screen" / "Install app"). Afterwards, share a DOI link from any app using **Notes** in the share sheet: the share target sends the link's `title`, `text`, and `url` to `/share`, extracts the DOI, and starts the same OCR pipeline without uploading a PDF. The share target uses the existing Zero Trust browser session, so sign in before sharing.
