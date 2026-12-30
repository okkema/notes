import os

import functions_framework
import requests
from flask import Request

import bucket
import doi
import markdown
import text
import unpaywall
from function import http


def _metadata_or_none(doi_value: str) -> dict | None:
    try:
        return doi.fetch_metadata(doi_value)
    except requests.exceptions.HTTPError as error:
        if error.response is not None and error.response.status_code == 404:
            return None
        raise


def _candidate_dois(hint: str | None, pages: list[str]) -> list[str]:
    candidates: list[str] = [hint] if hint else []
    for candidate in doi.find_dois(*pages):
        if candidate not in candidates:
            candidates.append(candidate)
    return candidates


@functions_framework.http
@http(method="POST")
def ocr_paper(request: Request):
    hint = (request.form.get("doi") or request.form.get("doi_hint") or "").strip()
    raw_key = (request.form.get("raw_key") or "").strip()

    if raw_key:
        pdf = bucket.download(raw_key)
    else:
        if not hint:
            return "Missing doi", 400
        try:
            pdf = unpaywall.download_pdf(hint, os.getenv("UNPAYWALL_EMAIL"))
        except unpaywall.NoOpenAccessPDFException:
            pdf = None

    pages = text.extract_text(pdf) if pdf else []
    resolved = None
    metadata = None
    for candidate in _candidate_dois(hint, pages if raw_key else []):
        found = _metadata_or_none(candidate)
        if found is not None:
            resolved, metadata = candidate, found
            break

    if resolved is None:
        return ("Stored raw PDF; no DOI found", 201) if raw_key else ("No PDF available", 201)

    contents = markdown.build(resolved, metadata, pages)
    bucket.upload(f"private/doi/{resolved}.md", contents.encode())
    if pdf:
        bucket.upload(f"private/doi/{resolved}.pdf", pdf)
        if raw_key and raw_key.startswith("private/raw/"):
            bucket.delete(raw_key)
        return "OK", 201
    return "Saved metadata only", 201
