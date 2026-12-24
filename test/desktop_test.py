"""Tests for the Windows app that need no window. test/packaging.test.mjs runs them with: python desktop_test.py"""
import os
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.request
from pathlib import Path
from unittest import mock

PACKAGING = Path(__file__).resolve().parent.parent / "packaging"
sys.path.insert(0, str(PACKAGING))
import desktop  # noqa: E402
import icon  # noqa: E402

NODE = os.environ.get("TEST_NODE") or shutil.which("node")
# This one starts a server, prints its address, and dies without any clean-up.
CRASHING_APP = """
import os, sys
sys.path.insert(0, sys.argv[1])
import desktop
print(desktop.Server(sys.argv[2], sys.argv[3]).url, flush=True)
os._exit(1)
"""


def answers(url):
    try:
        with urllib.request.urlopen(url + "api/state", timeout=5) as response:
            return response.status == 200
    except OSError:
        return False


class TempFolder(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory(prefix="code-hillclimb-desktop-", ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def project(self, name):
        path = self.folder / name
        path.mkdir()
        return path


class ServerTest(TempFolder):
    def test_it_answers_until_it_is_stopped(self):
        server = desktop.Server(NODE, self.project("مشروع one"), demo=True)
        self.addCleanup(server.stop)
        self.assertRegex(server.url, r"^http://127\.0\.0\.1:\d+/$")
        self.assertTrue(answers(server.url))
        server.stop()
        self.assertEqual(server.process.returncode, 0)
        self.assertFalse(answers(server.url))

    def test_it_stops_when_the_app_crashes(self):
        app = subprocess.run([sys.executable, "-c", CRASHING_APP, str(PACKAGING), NODE, str(self.project("one"))],
                             capture_output=True, encoding="utf-8", timeout=60)
        self.assertEqual(app.returncode, 1, app.stderr)
        url = app.stdout.strip()
        self.assertRegex(url, r"^http://127\.0\.0\.1:\d+/$")
        until = time.monotonic() + 10
        while answers(url) and time.monotonic() < until:
            time.sleep(0.1)
        self.assertFalse(answers(url))

    def test_a_failed_start_says_why(self):
        with self.assertRaisesRegex(desktop.StartError, "project folder not found"):
            desktop.Server(NODE, self.folder / "nowhere")

    def test_the_chosen_folder_wins_over_an_old_variable(self):
        project, other = self.project("one"), self.folder / "other.jsonl"
        other.write_text('{"stage":"gate","status":"passed"}\n', encoding="utf-8")
        with mock.patch.dict(os.environ, {desktop.EVENTS_VARIABLE: str(other)}):
            server = desktop.Server(NODE, project)
        self.addCleanup(server.stop)
        with urllib.request.urlopen(server.url + "api/state", timeout=5) as response:
            self.assertIn(b'"events":[]', response.read())


class DashboardTest(TempFolder):
    def setUp(self):
        super().setUp()
        self.dashboard = desktop.Dashboard(NODE, self.project("one"))
        self.addCleanup(self.dashboard.close)

    def test_switching_shows_the_new_project_and_then_stops_the_old_server(self):
        old, shown = self.dashboard.server, []

        def show(url):
            shown.append((url, answers(url), answers(old.url)))

        self.assertTrue(self.dashboard.switch(self.project("two"), show))
        self.assertEqual(shown, [(self.dashboard.url, True, True)])
        self.assertEqual(old.process.returncode, 0)
        self.dashboard.close()
        self.assertFalse(answers(self.dashboard.url))

    def test_a_failed_switch_keeps_the_project_that_is_open(self):
        before = self.dashboard.url
        with self.assertRaises(desktop.StartError):
            self.dashboard.switch(self.folder / "nowhere", self.fail)
        self.assertEqual(self.dashboard.url, before)
        self.assertTrue(answers(before))

    def test_a_switch_that_ends_after_the_window_closed_leaves_no_server(self):
        started, real = [], desktop.Server

        def remember(*arguments):
            started.append(real(*arguments))
            return started[-1]

        self.dashboard.close()
        with mock.patch.object(desktop, "Server", remember):
            self.assertFalse(self.dashboard.switch(self.project("two"), self.fail))
        self.assertEqual([server.process.returncode for server in started], [0])


class FindNodeTest(TempFolder):
    def test_a_program_in_the_current_folder_is_never_used(self):
        name = "node.exe" if desktop.ON_WINDOWS else "node"
        planted = self.project("planted") / name
        planted.write_text("", encoding="utf-8")
        before = os.getcwd()
        os.chdir(planted.parent)
        self.addCleanup(os.chdir, before)
        with mock.patch.dict(os.environ, {"PATH": os.pathsep.join(["", "."]), "ProgramFiles": "", "ProgramW6432": ""}):
            self.assertIsNone(desktop.find_node())
        with mock.patch.dict(os.environ, {"PATH": f'"{planted.parent}"'}):
            self.assertEqual(desktop.find_node(), str(planted))


class LastProjectTest(TempFolder):
    def test_it_is_remembered_while_it_exists(self):
        data, project = self.folder / "data", self.project("مشروع")
        self.assertIsNone(desktop.last_project(data))
        desktop.remember_project(project, data)
        self.assertEqual(desktop.last_project(data), project)
        project.rmdir()
        self.assertIsNone(desktop.last_project(data))

    def test_a_damaged_file_is_ignored(self):
        for text in ("", "{", "[]", '{"project": 5}'):
            (self.folder / "settings.json").write_text(text, encoding="utf-8")
            self.assertIsNone(desktop.last_project(self.folder), text)


class IconTest(unittest.TestCase):
    def test_every_size_is_where_the_header_says(self):
        data = icon.to_ico((16, 256))
        self.assertEqual(struct.unpack_from("<HHH", data), (0, 1, 2))
        small, large = (struct.unpack_from("<BBBBHHII", data, 6 + 16 * index) for index in range(2))
        self.assertEqual((small[0], large[0]), (16, 0))
        self.assertEqual(struct.unpack_from("<Iii", data, small[7]), (40, 16, 32))
        # 40 bytes of header, 4 per pixel, and a mask of 4 bytes per row.
        self.assertEqual(small[6], 40 + 16 * 16 * 4 + 16 * 4)
        self.assertEqual(data[large[7]:large[7] + 8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(large[7] + large[6], len(data))

    def test_the_corner_is_clear_and_the_line_is_drawn(self):
        rows = icon.draw(64)
        self.assertEqual(rows[0][0][3], 0)
        self.assertEqual(rows[10][32], (*icon.BACKGROUND, 255))
        self.assertEqual(rows[24][26], (*icon.STROKE, 255))


if __name__ == "__main__":
    unittest.main()
