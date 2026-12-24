"""Code Hillclimb for Windows: the live dashboard in its own window.

The window shows the page that scripts/dashboard.mjs serves on 127.0.0.1. This program starts that server on a free port,
and the server stops with the window. It adds no way to run a command or to change a project: it only picks which folder to watch.
"""
import argparse
import contextlib
import json
import os
import re
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

TITLE = "Code Hillclimb"
# install.ps1 puts the same id on the shortcuts, so that Windows shows the window and its shortcut as one app.
APP_ID = "CodeHillclimb.Desktop"
ON_WINDOWS = sys.platform == "win32"
# PyInstaller unpacks the scripts and the page beside the program. Without it they are in the repository.
ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
SERVER_SCRIPT = ROOT / "scripts" / "dashboard.mjs"
DATA = Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".local" / "share") / "CodeHillclimb"
CLIMB_FOLDER = ".code-hillclimb"
EVENTS_VARIABLE = "CODE_HILLCLIMB_EVENTS"
ADDRESS = re.compile(r"Dashboard: (http://127\.0\.0\.1:\d+/)")
START_SECONDS = 20
STOP_SECONDS = 5
WEBVIEW2_KEY = r"Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
INFORMATION, WARNING = 0x40, 0x30
ALREADY_EXISTS = 183
RESTORE = 9

NEEDS_NODE = "محتاج Node.js 18 أو أحدث. نزّله من nodejs.org وافتح البرنامج تاني.\n\nNode.js 18 or newer is needed. Install it from nodejs.org, then open the app again."
NOT_STARTED = "اللوحة ماقدرتش تبدأ.\nThe dashboard did not start.\n\n"
NOT_RECORDED = (f"المشروع ده لسه مفيهوش تسجيل. اللوحة هتبدأ تتملي لما الوكيل يعمل فولدر {CLIMB_FOLDER} ويشتغل.\n\n"
                f"Nothing is recorded in this project yet. The page fills up once it has a {CLIMB_FOLDER} folder and an agent works in it.")
IN_BROWSER = ("نافذة البرنامج مش متاحة على الجهاز ده (ناقصه Microsoft WebView2)، فاللوحة اتفتحت في المتصفح. اضغط OK لما تخلص عشان تتقفل.\n\n"
              "The app window needs Microsoft WebView2, so the page opened in your browser. Press OK when you are done, to stop it.")


class StartError(Exception):
    """The dashboard server did not start. The message is what it printed."""


# ---------- the server ----------

def find_node():
    """Looks only in absolute folders. Windows also tries the current folder, and that can be a project with its own node.exe."""
    folders = [folder.strip('"') for folder in os.environ.get("PATH", "").split(os.pathsep)]
    if ON_WINDOWS:
        folders += [os.path.join(os.environ.get(name, ""), "nodejs") for name in ("ProgramW6432", "ProgramFiles")]
    files = (Path(folder, "node.exe" if ON_WINDOWS else "node") for folder in folders if os.path.isabs(folder))
    return next((str(file) for file in files if file.is_file()), None)


class Server:
    """One dashboard server. It also stops by itself when this program dies, because its input pipe closes."""

    def __init__(self, node, project, demo=False):
        command = [node, str(SERVER_SCRIPT), "start", "--dir", str(project), "--port", "0", "--until-stdin-ends"]
        # The chosen folder decides what is shown. A variable left over from a shell must not replace it.
        environment = {name: value for name, value in os.environ.items() if name.upper() != EVENTS_VARIABLE}
        self.process = subprocess.Popen(
            command + ["--demo"] * demo, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            env=environment, encoding="utf-8", errors="replace", creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        self._dropping = threading.Thread(target=self._drop_output, daemon=True)
        try:
            self.url = self._read_address()
        except StartError:
            self.stop()
            raise
        self._dropping.start()

    def _read_address(self):
        too_slow = threading.Timer(START_SECONDS, self.process.kill)
        too_slow.start()
        printed = []
        try:
            for line in self.process.stdout:
                if address := ADDRESS.match(line):
                    return address[1]
                printed.append(line)
        finally:
            too_slow.cancel()
        raise StartError("".join(printed[-5:]).strip() or "no answer from Node.js")

    def _drop_output(self):
        """A full pipe would block the server."""
        for _ in self.process.stdout:
            pass

    def stop(self):
        with contextlib.suppress(OSError):
            self.process.stdin.close()
        try:
            self.process.wait(STOP_SECONDS)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()
        # The thread ends with the server's output. Closing the pipe while it still reads would raise an error there.
        if self._dropping.is_alive():
            self._dropping.join(STOP_SECONDS)
        if not self._dropping.is_alive():
            self.process.stdout.close()


class Dashboard:
    """The server that the window shows now. Another project gets a new server, and then the old one stops."""

    def __init__(self, node, project, demo=False):
        self.node = node
        self.server = Server(node, project, demo)
        self._closed = False
        self._lock = threading.Lock()

    @property
    def url(self):
        return self.server.url

    def switch(self, project, show):
        """`show` moves the window to the new address before the old server stops. Returns False after the window closed."""
        new = Server(self.node, project)
        with self._lock:
            if not self._closed:
                old, self.server = self.server, new
            else:
                old = None
        if old is None:
            new.stop()
            return False
        try:
            show(new.url)
        finally:
            old.stop()
        return True

    def close(self):
        with self._lock:
            self._closed = True
        self.server.stop()


# ---------- the last project ----------

def last_project(data=DATA):
    try:
        project = json.loads((data / "settings.json").read_text(encoding="utf-8"))["project"]
        return Path(project) if Path(project).is_dir() else None
    except (OSError, ValueError, KeyError, TypeError):
        return None


def remember_project(project, data=DATA):
    """Forgetting the last project is not worth an error."""
    with contextlib.suppress(OSError):
        data.mkdir(parents=True, exist_ok=True)
        (data / "settings.json").write_text(json.dumps({"project": str(project)}), encoding="utf-8")


# ---------- Windows ----------

def tell(message, kind=INFORMATION):
    if ON_WINDOWS:
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, message, TITLE, kind)
    else:
        print(message, file=sys.stderr)


def set_app_id():
    if ON_WINDOWS:
        import ctypes
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_ID)


def is_first_copy():
    """Windows removes the name when this program ends, so the handle stays open on purpose."""
    if not ON_WINDOWS:
        return True
    import ctypes
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.CreateMutexW(None, False, f"Local\\{APP_ID}")
    return ctypes.get_last_error() != ALREADY_EXISTS


def raise_open_window():
    import ctypes
    from ctypes import wintypes
    user32 = ctypes.WinDLL("user32")
    user32.FindWindowW.argtypes = [wintypes.LPCWSTR, wintypes.LPCWSTR]
    user32.FindWindowW.restype = wintypes.HWND
    user32.IsIconic.argtypes = user32.SetForegroundWindow.argtypes = [wintypes.HWND]
    user32.ShowWindow.argtypes = [wintypes.HWND, ctypes.c_int]
    window = user32.FindWindowW(None, TITLE)
    if not window:
        return False
    if user32.IsIconic(window):
        user32.ShowWindow(window, RESTORE)
    user32.SetForegroundWindow(window)
    return True


def has_webview2():
    """Microsoft documents this check: a version other than 0.0.0.0 in one of these keys."""
    if not ON_WINDOWS:
        return False
    import winreg
    places = [(winreg.HKEY_LOCAL_MACHINE, rf"SOFTWARE\WOW6432Node\{WEBVIEW2_KEY}"),
              (winreg.HKEY_LOCAL_MACHINE, rf"SOFTWARE\{WEBVIEW2_KEY}"), (winreg.HKEY_CURRENT_USER, rf"Software\{WEBVIEW2_KEY}")]
    for hive, path in places:
        with contextlib.suppress(OSError), winreg.OpenKey(hive, path) as key:
            if winreg.QueryValueEx(key, "pv")[0] not in ("", "0.0.0.0"):
                return True
    return False


# ---------- the window ----------

def show_window(dashboard):
    """Returns when the window closes."""
    import webview
    from webview.menu import MenuAction

    def choose_project():
        chosen = window.create_file_dialog(webview.FileDialog.FOLDER)
        if not chosen:
            return
        project = Path(chosen[0])
        try:
            if not dashboard.switch(project, window.load_url):
                return
        except (StartError, OSError) as error:
            tell(NOT_STARTED + str(error), WARNING)
            return
        remember_project(project)
        if not (project / CLIMB_FOLDER).is_dir():
            tell(NOT_RECORDED)

    webview.settings["ALLOW_FILE_URLS"] = False
    window = webview.create_window(
        TITLE, dashboard.url, width=1320, height=880, min_size=(420, 560), background_color="#0B1220", text_select=True, zoomable=True,
        menu=[MenuAction("افتح مشروع… / Open project…", choose_project)])
    webview.start(gui="edgechromium", private_mode=False, storage_path=str(DATA / "WebView2"))


def show_in_browser(dashboard):
    webbrowser.open(dashboard.url)
    tell(IN_BROWSER)


def parse_arguments(argv):
    parser = argparse.ArgumentParser(prog="CodeHillclimb", description="Watch a climb in its own window.")
    parser.add_argument("--dir", type=Path, help="the project folder to watch")
    parser.add_argument("--demo", action="store_true", help="start with an invented climb")
    return parser.parse_args(argv)


def main(argv=None):
    arguments = parse_arguments(argv)
    set_app_id()
    opened_from_icon = not arguments.dir and not arguments.demo
    if opened_from_icon and not is_first_copy() and raise_open_window():
        return 0
    node = find_node()
    if not node:
        tell(NEEDS_NODE, WARNING)
        return 1
    project = arguments.dir.resolve() if arguments.dir else last_project()
    try:
        # Without a project there is nothing to follow yet, so the first run shows the demo from this program's own folder.
        DATA.mkdir(parents=True, exist_ok=True)
        dashboard = Dashboard(node, project or DATA, demo=arguments.demo or not project)
    except (StartError, OSError) as error:
        tell(NOT_STARTED + str(error), WARNING)
        return 1
    try:
        (show_window if has_webview2() else show_in_browser)(dashboard)
    finally:
        dashboard.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
