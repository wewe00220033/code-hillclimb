# Recipe for PyInstaller. Run packaging\build.ps1, which also draws the icon that is used here.
import json

from PyInstaller.utils.win32.versioninfo import (
    FixedFileInfo, StringFileInfo, StringStruct, StringTable, VarFileInfo, VarStruct, VSVersionInfo)

ROOT = os.path.dirname(SPECPATH)
NAME = "CodeHillclimb"
with open(os.path.join(ROOT, "package.json"), encoding="utf-8") as file:
    VERSION = json.load(file)["version"]
NUMBERS = (*map(int, VERSION.split(".")), 0)
TEXTS = {
    "FileDescription": "Code Hillclimb", "ProductName": "Code Hillclimb", "CompanyName": "code-hillclimb contributors",
    "LegalCopyright": "MIT License", "OriginalFilename": f"{NAME}.exe", "FileVersion": VERSION, "ProductVersion": VERSION,
}
details = VSVersionInfo(
    ffi=FixedFileInfo(filevers=NUMBERS, prodvers=NUMBERS),
    kids=[StringFileInfo([StringTable("040904B0", [StringStruct(*text) for text in TEXTS.items()])]),
          VarFileInfo([VarStruct("Translation", [1033, 1200])])])

# The window needs only the dashboard, so the other scripts stay out.
datas = [(os.path.join(ROOT, *source.split("/")), target) for source, target in [
    ("scripts/dashboard.mjs", "scripts"), ("scripts/lib", "scripts/lib"), ("assets/dashboard", "assets/dashboard")]]
a = Analysis([os.path.join(SPECPATH, "desktop.py")], datas=datas, excludes=["tkinter", "setuptools", "pip"])
a.datas = [entry for entry in a.datas if not entry[0].endswith("pywebview-android.jar")]
exe = EXE(PYZ(a.pure), a.scripts, exclude_binaries=True, name=NAME, console=False, version=details, upx=False,
          icon=os.path.join(ROOT, "build", "code-hillclimb.ico"))
COLLECT(exe, a.binaries, a.datas, name=NAME, upx=False)
