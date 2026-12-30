from unittest.mock import Mock, patch

import pytest
import requests

from unpaywall import NoOpenAccessPDFException, download_pdf


@patch("requests.get")
def test_download_pdf_returns_pdf_bytes(mock_get):
    mock_api = Mock()
    mock_api.json.return_value = {
        "best_oa_location": {"url_for_pdf": "https://example.org/paper.pdf"},
    }
    mock_pdf = Mock()
    mock_pdf.content = b"%PDF-1.4 fake"
    mock_get.side_effect = [mock_api, mock_pdf]

    result = download_pdf("10.1000/example", "me@example.org")

    assert result == b"%PDF-1.4 fake"


@patch("requests.get")
def test_download_pdf_raises_without_oa_location(mock_get):
    mock_api = Mock()
    mock_api.json.return_value = {"best_oa_location": None}
    mock_get.side_effect = [mock_api]

    with pytest.raises(NoOpenAccessPDFException):
        download_pdf("10.1000/example", "me@example.org")


@patch("requests.get")
def test_download_pdf_maps_unpaywall_404_to_no_open_access(mock_get):
    mock_api = Mock()
    mock_api.raise_for_status.side_effect = requests.exceptions.HTTPError(
        "404 Client Error: Not Found", response=Mock(status_code=404)
    )
    mock_get.return_value = mock_api

    with pytest.raises(NoOpenAccessPDFException):
        download_pdf("10.1000/example", "me@example.org")
    mock_api.json.assert_not_called()


@patch("requests.get")
def test_download_pdf_propagates_other_unpaywall_errors(mock_get):
    mock_api = Mock()
    mock_api.raise_for_status.side_effect = requests.exceptions.HTTPError(
        "500 Server Error", response=Mock(status_code=500)
    )
    mock_get.return_value = mock_api

    with pytest.raises(requests.exceptions.HTTPError):
        download_pdf("10.1000/example", "me@example.org")
