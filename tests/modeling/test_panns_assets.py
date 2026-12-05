from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from echo.modeling.panns_assets import (
    PANNS_LABELS_GIT_BLOB_SHA1,
    _git_blob_sha1,
    ensure_panns_labels,
)


class PannsAssetsTests(unittest.TestCase):
    def test_bundled_labels_materialize_without_network(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "class_labels_indices.csv"
            with patch(
                "echo.modeling.panns_assets.urlopen",
                side_effect=AssertionError("network must not be used"),
            ):
                result = ensure_panns_labels(target)
            data = result.read_bytes()
            self.assertEqual(_git_blob_sha1(data), PANNS_LABELS_GIT_BLOB_SHA1)
            self.assertEqual(len(data.decode("utf-8").splitlines()) - 1, 527)


if __name__ == "__main__":
    unittest.main()
