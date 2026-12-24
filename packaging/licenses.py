"""Collects the licenses of the libraries inside the built program, because sharing it requires them. Usage: python licenses.py <file>"""
import sys
import sysconfig
from importlib.metadata import distribution
from pathlib import Path

PACKED = ("pywebview", "pythonnet", "clr_loader", "cffi", "pycparser", "bottle", "proxy_tools", "typing_extensions", "pyinstaller")
RULE = "=" * 78


def is_license(file):
    return file.name.upper().startswith(("LICENSE", "COPYING", "NOTICE")) and file.suffix.lower() in ("", ".txt", ".md", ".rst")


def section(title, *texts):
    return "\n\n".join([f"{RULE}\n{title}", *(text.strip() for text in texts)])


def read(file):
    return Path(file).read_text(encoding="utf-8", errors="replace")


def library(name):
    package = distribution(name)
    kind = package.metadata.get("License-Expression") or package.metadata.get("License") or "see the project page"
    title = f"{package.metadata['Name']} {package.version} - {kind.splitlines()[0][:100]}"
    return section(title, *(read(package.locate_file(file)) for file in package.files or [] if is_license(file)))


def main(target):
    python = Path(sysconfig.get_path("stdlib")).parent / "LICENSE.txt"
    sections = [
        "Third-party software included in the Code Hillclimb Windows build.",
        section("Microsoft WebView2 SDK (ships inside pywebview)", read(Path(__file__).with_name("WebView2-LICENSE.txt"))),
        *map(library, PACKED),
        section(f"Python {sys.version.split()[0]} - PSF-2.0", read(python)),
    ]
    Path(target).write_text("\n\n".join(sections) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1])
