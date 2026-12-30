import re
from urllib.parse import unquote

import requests

DOI_RE = re.compile(r"10\.\d{4,9}(?:/|%2F)[^\s\"'<>#?]+", re.IGNORECASE)


def find_dois(*values: str | None) -> list[str]:
    found: list[str] = []
    for value in values:
        if not value:
            continue
        for match in DOI_RE.finditer(value):
            doi = unquote(match.group(0))
            doi = re.sub(r"\.pdf$", "", doi, flags=re.IGNORECASE)
            doi = re.sub(r"[.,;]+$", "", doi)
            if re.match(r"^\d{2}\.", doi) and doi not in found:
                found.append(doi)
    return found


def find_doi(*values: str | None) -> str | None:
    found = find_dois(*values)
    return found[0] if found else None


def _authors(message: dict) -> str:
    authors = message.get("author", [])
    return "; ".join(f"{a.get('family', '')}, {a.get('given', '')}" for a in authors)


def fetch_metadata(doi: str) -> dict:
    url = f"https://api.crossref.org/works/{doi}"
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    message = response.json()["message"]
    return {
        "title": (message.get("title") or [""])[0],
        "authors": _authors(message),
        "journal": (message.get("container-title") or [""])[0],
        "year": message["issued"]["date-parts"][0][0],
    }
