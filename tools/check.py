"""Check all built Jekyll pages, optionally with --baseurl /repo."""

import argparse
import posixpath
import re
from functools import lru_cache
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


SITE = Path(__file__).resolve().parents[1] / "_site"
NAVIGATION = SITE.parent / "_data" / "navigation.yml"


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.anchors = set()
        self.links = []
        self.images = []
        self.nav_depth = 0
        self.nav_links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "nav":
            self.nav_depth += 1
        if self.nav_depth and tag == "a" and "href" in attrs:
            self.nav_links.append(attrs)
        if attrs.get("id"):
            self.anchors.add(attrs["id"])
        if tag == "a" and attrs.get("name"):
            self.anchors.add(attrs["name"])
        for key in ("href", "src"):
            if key in attrs:
                self.links.append(attrs[key] or "")
        if tag == "img":
            self.images.append(attrs)

    def handle_endtag(self, tag):
        if tag == "nav" and self.nav_depth:
            self.nav_depth -= 1


@lru_cache(None)
def parse(path):
    page = Page()
    page.feed(path.read_text(encoding="utf-8"))
    page.close()
    return page


def local_path(url, base, source):
    path = unquote(url.path)
    if not path:
        return source
    if not path.startswith("/"):
        path = posixpath.join(base + "/", source.parent.relative_to(SITE).as_posix(), path)
    path = posixpath.normpath(path.replace("\\", "/"))
    if path != base and not path.startswith(base + "/"):
        raise ValueError("outside baseurl")
    target = (SITE / path[len(base):].lstrip("/")).resolve()
    if not target.is_relative_to(SITE.resolve()):
        raise ValueError("outside _site")
    if target.is_dir():
        target /= "index.html"
    if not target.is_file():
        raise ValueError("missing file")
    return target


def navigation_hrefs(base):
    hrefs = []
    for number, line in enumerate(NAVIGATION.read_text(encoding="utf-8-sig").splitlines(), 1):
        field = re.match(r"^\s*(?:-\s+)?path\s*:\s*(.*)$", line)
        if not field:
            continue
        path = re.fullmatch(r"""(["']?)(/[^\s"']*)\1(?:\s+#.*)?\s*""", field[1])
        if not path:
            raise ValueError(f"Invalid navigation path on line {number}")
        hrefs.append(base + path[2])
    if not hrefs:
        raise ValueError("No navigation paths found")
    return hrefs


def check(baseurl):
    parse.cache_clear()
    base = "/" + baseurl.strip("/") if baseurl.strip("/") else ""
    index = SITE / "index.html"
    if not index.is_file():
        return ["Missing _site/index.html; run Jekyll build first."]
    try:
        expected_nav = navigation_hrefs(base)
    except (OSError, ValueError) as error:
        return [f"_data/navigation.yml: {error}"]
    errors = []
    for source in sorted(SITE.rglob("*")):
        if source.suffix.lower() not in (".html", ".htm") or not source.is_file():
            continue
        for error in check_page(source, base, expected_nav):
            errors.append(f"{source.relative_to(SITE).as_posix()}: {error}")
    return errors


def check_page(source, base, expected_nav):
    errors = []
    if re.search(r"{{|{%", source.read_text(encoding="utf-8")):
        errors.append("Unrendered Liquid")
    page = parse(source)
    actual_nav = [link["href"] for link in page.nav_links]
    if actual_nav != expected_nav:
        errors.append(f"Expected nav hrefs {expected_nav!r}, found {actual_nav!r}")
    in_course = source.parent.parent == SITE / "teaching"
    active = "location" if in_course else "page"
    current = [link["href"] for link in page.nav_links if link.get("aria-current") == active]
    if len(current) != 1:
        errors.append(f'Expected one nav link with aria-current="{active}"')
    targets = {}
    for link in dict.fromkeys(page.links):
        try:
            url = urlsplit(link.strip())
            if url.scheme or url.netloc:
                continue
            target = local_path(url, base, source)
            targets[link] = target
            if url.fragment and target.suffix.lower() in (".html", ".htm"):
                if unquote(url.fragment) not in parse(target).anchors:
                    errors.append(f"{link}: missing fragment")
        except (OSError, ValueError) as error:
            errors.append(f"{link}: {error}")

    expected_target = SITE / "teaching/index.html" if in_course else source
    if len(current) == 1 and targets.get(current[0]) != expected_target:
        errors.append(f'{current[0]}: incorrect active menu')

    if source != SITE / "index.html":
        return errors
    for image in page.images:
        label = " ".join(image.get(key) or "" for key in ("id", "class", "alt", "src"))
        if not re.search("portrait|profile|headshot|avatar", label, re.I):
            continue
        try:
            url = urlsplit((image.get("src") or "").strip())
            if url.path and not url.scheme and not url.netloc:
                target = local_path(url, base, source)
                if target.suffix.lower() not in (".html", ".htm") and target.stat().st_size:
                    break
        except (OSError, ValueError):
            continue
    else:
        errors.append("Missing or empty local portrait image")
    return errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseurl", default="")
    problems = check(parser.parse_args().baseurl)
    if problems:
        raise SystemExit("\n".join(problems))
    print("All page checks passed.")
