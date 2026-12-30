from doi import find_doi


def test_find_doi_from_text():
    assert find_doi("See https://doi.org/10.1234/abc.def for details") == "10.1234/abc.def"


def test_find_doi_decodes_encoded_slash():
    assert find_doi("10.1234%2Fabc") == "10.1234/abc"


def test_find_doi_strips_pdf_suffix_and_punctuation():
    assert find_doi("https://www.jstor.org/stable/pdf/10.1163/j.ctv2kqwzpk.7.pdf") == "10.1163/j.ctv2kqwzpk.7"
    assert find_doi("DOI: 10.1163/9789004273993_003.") == "10.1163/9789004273993_003"


def test_find_doi_returns_first_candidate():
    assert find_doi("no doi here", "prefer 10.1000/first then 10.1000/second") == "10.1000/first"


def test_find_dois_returns_all_unique_candidates():
    from doi import find_dois

    assert find_dois("10.1000/first and 10.1000/second", "10.1000/first") == [
        "10.1000/first",
        "10.1000/second",
    ]


def test_find_doi_returns_none_without_doi():
    assert find_doi("Some paper", "https://example.com/paper", None) is None
