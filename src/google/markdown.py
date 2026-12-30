from urllib.parse import quote

HOST = "https://private.notes.okkema.org"


def _repeated_lines(pages: list[str]) -> set[str]:
    non_empty = [page for page in pages if any(line.strip() for line in page.splitlines())]
    if len(non_empty) < 2:
        return set()
    per_page = [
        {line.strip() for line in page.splitlines() if line.strip()}
        for page in non_empty
    ]
    return set.intersection(*per_page)


def _clean_pages(pages: list[str]) -> list[str]:
    repeated = _repeated_lines(pages)
    cleaned = []
    for page in pages:
        lines = [
            line for line in page.splitlines()
            if line.strip() not in repeated and not line.strip().isdigit()
        ]
        text = "\n".join(lines).strip()
        if text:
            cleaned.append(text)
    return cleaned


def build(doi: str, metadata: dict, pages: list[str]) -> str:
    slug = quote(doi, safe="/")
    frontmatter = "\n".join([
        "---",
        f'title: "{metadata.get("title", "")}"',
        f'authors: "{metadata.get("authors", "")}"',
        f'journal: "{metadata.get("journal", "")}"',
        f"year: {metadata.get('year', '')}",
        f'doi: "{doi}"',
        f"url: https://doi.org/{slug}",
        f"pdf: {HOST}/doi/{slug}.pdf",
        "---",
    ])
    sections = "\n\n".join(_clean_pages(pages))
    return f"{frontmatter}\n\n{sections}\n"
