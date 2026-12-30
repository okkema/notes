from io import BytesIO
from unittest.mock import Mock, patch

import pytest
import requests
from flask import Flask, request

import main
import unpaywall


@pytest.fixture
def app():
    return Flask(__name__)


@patch("main.bucket.upload")
@patch("main.markdown.build", return_value="# Paper")
@patch("main.doi.fetch_metadata", return_value={"title": "Paper"})
@patch("main.text.extract_text", return_value=["Page text"])
@patch("main.unpaywall.download_pdf", return_value=b"%PDF-1.4 downloaded")
def test_ocr_paper_downloads_pdf_from_doi_and_ignores_uploads(
    mock_download, mock_text, mock_metadata, mock_build, mock_upload, app
):
    data = {"doi": "10.1000/example"}
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("OK", 201)
    mock_download.assert_called_once_with("10.1000/example", None)
    mock_upload.assert_any_call("private/doi/10.1000/example.pdf", b"%PDF-1.4 downloaded")
    mock_upload.assert_any_call("private/doi/10.1000/example.md", b"# Paper")


@patch("main.bucket.delete")
@patch("main.bucket.upload")
@patch("main.markdown.build", return_value="# Chapter")
@patch("main.doi.fetch_metadata", return_value={"title": "What Is the Third Estate?"})
@patch("main.text.extract_text", return_value=["Chapter text with 10.1163/9789004273993_003"])
@patch("main.bucket.download", return_value=b"%PDF-1.4 raw chapter")
def test_ocr_paper_moves_raw_pdf_to_doi_using_doi_from_pdf(
    mock_download, mock_text, mock_metadata, mock_build, mock_upload, mock_delete, app
):
    data = {"raw_key": "private/raw/abc.pdf"}
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("OK", 201)
    mock_download.assert_called_once_with("private/raw/abc.pdf")
    mock_metadata.assert_called_once_with("10.1163/9789004273993_003")
    mock_upload.assert_any_call("private/doi/10.1163/9789004273993_003.pdf", b"%PDF-1.4 raw chapter")
    mock_upload.assert_any_call("private/doi/10.1163/9789004273993_003.md", b"# Chapter")
    mock_delete.assert_called_once_with("private/raw/abc.pdf")


@patch("main.bucket.delete")
@patch("main.bucket.upload")
@patch("main.text.extract_text", return_value=["No identifier in this document"])
@patch("main.bucket.download", return_value=b"%PDF-1.4 raw")
def test_ocr_paper_keeps_raw_pdf_when_no_doi_found(
    mock_download, mock_text, mock_upload, mock_delete, app
):
    data = {"raw_key": "private/raw/abc.pdf"}
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("Stored raw PDF; no DOI found", 201)
    mock_upload.assert_not_called()
    mock_delete.assert_not_called()


@patch("main.bucket.delete")
@patch("main.bucket.upload")
@patch("main.markdown.build", return_value="# Refreshed")
@patch("main.doi.fetch_metadata", return_value={"title": "Paper"})
@patch("main.text.extract_text", return_value=["Refreshed text"])
@patch("main.bucket.download", return_value=b"%PDF-1.4 stored")
def test_ocr_paper_keeps_stored_doi_pdf_when_reprocessing(
    mock_download, mock_text, mock_metadata, mock_build, mock_upload, mock_delete, app
):
    data = {
        "doi": "10.1000/example",
        "doi_hint": "10.1000/example",
        "raw_key": "private/doi/10.1000/example.pdf",
    }
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("OK", 201)
    mock_download.assert_called_once_with("private/doi/10.1000/example.pdf")
    mock_upload.assert_any_call("private/doi/10.1000/example.md", b"# Refreshed")
    mock_delete.assert_not_called()


@patch("main.bucket.upload")
@patch("main.markdown.build", return_value="---\ntitle: Paper\n---\n")
@patch("main.doi.fetch_metadata", return_value={"title": "Paper"})
@patch("main.unpaywall.download_pdf", side_effect=unpaywall.NoOpenAccessPDFException("10.1000/example"))
def test_ocr_paper_writes_metadata_only_note_when_no_pdf(
    mock_download, mock_metadata, mock_build, mock_upload, app
):
    data = {"doi": "10.1000/example"}
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("Saved metadata only", 201)
    mock_build.assert_called_once_with("10.1000/example", {"title": "Paper"}, [])
    mock_upload.assert_called_once_with("private/doi/10.1000/example.md", b"---\ntitle: Paper\n---\n")


@patch("main.bucket.upload")
@patch("main.markdown.build", return_value="---\ntitle: Paper\n---\n")
@patch("main.doi.fetch_metadata", return_value={"title": "Paper"})
@patch("unpaywall.requests.get")
def test_ocr_paper_writes_metadata_only_note_on_unpaywall_404(
    mock_get, mock_metadata, mock_build, mock_upload, app
):
    mock_get.return_value.raise_for_status.side_effect = requests.exceptions.HTTPError(
        "404 Client Error: Not Found", response=Mock(status_code=404)
    )
    data = {"doi": "10.1000/example"}
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("Saved metadata only", 201)
    mock_upload.assert_called_once_with("private/doi/10.1000/example.md", b"---\ntitle: Paper\n---\n")


@patch("main.bucket.upload")
@patch("main.doi.fetch_metadata", side_effect=requests.exceptions.HTTPError(
    "404 Client Error: Not Found", response=Mock(status_code=404)
))
@patch("main.unpaywall.download_pdf", side_effect=unpaywall.NoOpenAccessPDFException("10.1000/example"))
def test_ocr_paper_does_not_fail_on_unknown_doi(mock_download, mock_metadata, mock_upload, app):
    data = {"doi": "10.1000/example"}
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("No PDF available", 201)
    mock_upload.assert_not_called()
