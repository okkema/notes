from markdown import build


def test_build_includes_frontmatter_and_pdf_link():
    metadata = {
        "title": "An Example Paper",
        "authors": "Lovelace, Ada",
        "journal": "Example Journal",
        "year": 2021,
    }
    pages = ["Page one text", "Page two text"]

    result = build("10.1000/example", metadata, pages)

    assert 'title: "An Example Paper"' in result
    assert 'doi: "10.1000/example"' in result
    assert "url: https://doi.org/10.1000/example" in result
    assert "pdf: https://private.notes.okkema.org/doi/10.1000/example.pdf" in result
    assert "Page one text" in result
    assert "Page two text" in result
    assert "## Page" not in result


def test_build_removes_page_numbers_bare_numbers_and_watermarks():
    metadata = {"title": "Paper"}
    pages = [
        "1\nDownloaded from Example Library\nUnique first page text\nJournal Footer 2021",
        "2\nDownloaded from Example Library\nUnique second page text\nJournal Footer 2021",
        "3\nDownloaded from Example Library\nUnique third page text\nJournal Footer 2021",
    ]

    result = build("10.1000/example", metadata, pages)

    assert "Unique first page text" in result
    assert "Unique second page text" in result
    assert "Unique third page text" in result
    assert "Downloaded from Example Library" not in result
    assert "Journal Footer 2021" not in result
    assert "## Page" not in result
    for line in result.splitlines():
        assert not line.strip().isdigit()


def test_build_removes_watermarks_even_when_a_page_is_blank():
    pages = [
        "Shared watermark\nFirst page text",
        "   \n",
        "Shared watermark\nThird page text",
    ]

    result = build("10.1000/example", {"title": "Paper"}, pages)

    assert "First page text" in result
    assert "Third page text" in result
    assert "Shared watermark" not in result


def test_build_keeps_single_page_content_except_bare_numbers():
    result = build("10.1000/example", {"title": "Paper"}, ["1\nOnly page text\n1"])

    assert "Only page text" in result
    assert "## Page" not in result
    for line in result.splitlines():
        assert not line.strip().isdigit()
