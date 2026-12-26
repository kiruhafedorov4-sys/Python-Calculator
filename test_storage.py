import tempfile
import unittest
from pathlib import Path
from server import read_database, write_database


class StorageTests(unittest.TestCase):
    def test_round_trip(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'test.db'
            self.assertEqual(read_database(path), '[]')
            write_database('[{"name":"Физика","formulas":[]}]', path)
            self.assertIn('Физика', read_database(path))
            write_database('[]', path)
            self.assertEqual(read_database(path), '[]')

    def test_invalid_data_preserves_database(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'test.db'
            write_database('[1]', path)
            with self.assertRaises(ValueError):
                write_database('{}', path)
            self.assertEqual(read_database(path), '[1]')
