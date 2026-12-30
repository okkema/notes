from io import BytesIO
from unittest.mock import Mock, patch

import pytest
import requests
from flask import Flask, request

import main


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
    data = {
        "doi": "10.1000/example",
        "file": (BytesIO(b"%PDF-1.4 uploaded"), "paper.pdf"),
    }
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("OK", 201)
    mock_download.assert_called_once_with("10.1000/example", None)
    mock_upload.assert_any_call("private/doi/10.1000/example.pdf", b"%PDF-1.4 downloaded")


@patch("unpaywall.requests.get")
def test_ocr_paper_returns_422_when_unpaywall_returns_404(mock_get, app):
    mock_get.return_value.raise_for_status.side_effect = requests.exceptions.HTTPError(
        "404 Client Error: Not Found", response=Mock(status_code=404)
    )
    data = {"doi": "10.1000/example"}
    with app.test_request_context("/ocr", method="POST", data=data, content_type="multipart/form-data"):
        status = main.ocr_paper(request)

    assert status == ("No open access PDF found", 422)
