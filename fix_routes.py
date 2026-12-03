#!/usr/bin/env python3
"""把 Game/ 与 Wiki/ 下 index.html 的本地资源引用改为站点根目录绝对路径。

GitHub Pages 下子目录页面需要以项目根目录为基准引用资源，
例如 Game/IdleGame/assets/app.js，而不是相对当前页面的 ./assets/app.js。
脚本会在缺失时补上 <base href="/">，使根目录基准路径生效。

用法：
    python fix_routes.py            # 执行修复并写回文件
    python fix_routes.py --dry-run  # 仅预览将要进行的修改
    python fix_routes.py --root D:/path/to/site  # 指定站点根目录
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path
from typing import Iterable

CATEGORY_DIRS = ("Game", "Wiki", "wiki")
HTML_NAME = "index.html"
ATTR_RE = re.compile(
    r'(?P<attr>\b(?:src|href)\s*=\s*)(?P<quote>["\'])(?P<url>[^"\']*)(?P=quote)',
    re.IGNORECASE,
)
BASE_TAG_RE = re.compile(r"<base\b[^>]*>", re.IGNORECASE)
ROOT_BASE_TAG = '<base href="/">'
EXTERNAL_SCHEME_RE = re.compile(r"^[A-Za-z][A-Za-z0-9+.\-]*:")
EXT_FALLBACKS = (".svg", ".ico", ".png", ".jpg", ".jpeg", ".webp")


def is_local_reference(url: str) -> bool:
    """判断是否为需要规范化为根目录绝对路径的本地资源引用。"""
    value = url.strip()
    if not value or value in ("/", "./", "../") or value.startswith("#"):
        return False
    if EXTERNAL_SCHEME_RE.match(value):
        return False
    return not value.startswith("//")


def find_candidate(base: Path, parts: Iterable[str]) -> Path | None:
    """在 base 下按 parts 定位实际文件，支持同主名扩展名回退。"""
    target = base.joinpath(*parts)
    if target.is_file():
        return target
    if target.suffix:
        for ext in EXT_FALLBACKS:
            if ext.lower() == target.suffix.lower():
                continue
            alt = target.with_suffix(ext)
            if alt.is_file():
                return alt
    return None


def resolve_reference(html_path: Path, url: str, root: Path) -> str | None:
    """返回基于站点根目录的 URL；无法定位实际文件时返回 None。"""
    value = url.strip()
    parts = [part for part in value.split("/") if part not in ("", ".")]
    if not parts:
        return None

    html_dir = html_path.parent
    is_absolute = value.startswith("/")
    candidates: list[Path] = []

    if is_absolute:
        root_candidate = find_candidate(root, parts)
        if root_candidate is not None:
            candidates.append(root_candidate)
        # Vite 默认输出 /assets/app.js，实际位于当前子项目目录。
        for skip in range(len(parts)):
            tail = parts[skip:]
            if ".." in tail:
                continue
            candidate = find_candidate(html_dir, tail)
            if candidate is not None:
                candidates.append(candidate)
                break
    else:
        # 先按当前页面解析 ./assets/app.js 等既有相对引用。
        relative_candidate = find_candidate(html_dir, parts)
        if relative_candidate is not None:
            candidates.append(relative_candidate)
        # 再按站点根目录解析 Game/... / Wiki/... 形态的引用。
        root_candidate = find_candidate(root, parts)
        if root_candidate is not None:
            candidates.append(root_candidate)

    resolved_root = root.resolve()
    for candidate in candidates:
        try:
            resolved = candidate.resolve().relative_to(resolved_root)
        except ValueError:
            continue
        return resolved.as_posix()

    return None


def iter_html_files(root: Path) -> list[Path]:
    """遍历 Game/ 与 Wiki/ 下的 index.html（大小写目录去重）。"""
    found: list[Path] = []
    seen: set[Path] = set()
    for name in CATEGORY_DIRS:
        category = root / name
        if not category.is_dir():
            continue
        for html_path in sorted(category.rglob(HTML_NAME)):
            resolved = html_path.resolve()
            if resolved in seen:
                continue
            seen.add(resolved)
            found.append(html_path)
    return found


def process_file(html_path: Path, root: Path, dry_run: bool) -> tuple[int, int, bool]:
    """处理单个 HTML，返回 (修复数, 警告数, 是否有修改)。"""
    try:
        with html_path.open("r", encoding="utf-8", newline="") as handle:
            original = handle.read()
    except OSError as exc:
        print(f"  [ERROR] 读取失败: {exc}")
        return 0, 1, False

    fixes: list[tuple[str, str]] = []
    warnings: list[str] = []

    def replace(match: re.Match[str]) -> str:
        attr = match.group("attr")
        quote = match.group("quote")
        url = match.group("url")
        if not is_local_reference(url):
            return match.group(0)
        original_url = url.strip()
        new_url = resolve_reference(html_path, original_url, root)
        if new_url is None:
            warnings.append(original_url)
            return match.group(0)
        if new_url == original_url:
            return match.group(0)
        fixes.append((original_url, new_url))
        return f"{attr}{quote}{new_url}{quote}"

    updated = ATTR_RE.sub(replace, original)
    if BASE_TAG_RE.search(updated) is None:
        updated, count = re.subn(
            r"(<head\b[^>]*>)",
            lambda match: match.group(1) + "\n    " + ROOT_BASE_TAG,
            updated,
            count=1,
            flags=re.IGNORECASE,
        )
        if count:
            fixes.append(("<head>", ROOT_BASE_TAG))

    try:
        display_path = html_path.relative_to(root).as_posix()
    except ValueError:
        display_path = str(html_path)
    print(f"[SCAN] {display_path}")

    for old, new in fixes:
        print(f"  [OK]   {old} -> {new}")
    for url in warnings:
        print(f"  [WARN] {url} -> 未找到对应文件，保留原值")

    changed = updated != original
    if changed and not dry_run:
        try:
            with html_path.open("w", encoding="utf-8", newline="") as handle:
                handle.write(updated)
        except OSError as exc:
            print(f"  [ERROR] 写入失败: {exc}")
            return len(fixes), len(warnings) + 1, False

    return len(fixes), len(warnings), changed


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="把子项目 HTML 的本地资源引用改为基于站点根目录的绝对路径"
    )
    parser.add_argument("--dry-run", action="store_true", help="仅预览修改，不写入文件")
    parser.add_argument(
        "--root",
        type=Path,
        default=Path(__file__).resolve().parent,
        help="站点根目录（默认：脚本所在目录）",
    )
    args = parser.parse_args(argv)

    root = args.root.resolve()
    if not root.is_dir():
        print(f"[ERROR] 根目录不存在: {root}")
        return 1

    html_files = iter_html_files(root)
    print(f"[INFO] 站点根目录: {root}")
    print(f"[INFO] 找到 {len(html_files)} 个页面文件")
    if args.dry_run:
        print("[INFO] 预览模式：不会写入文件")

    total_fixes = 0
    total_warnings = 0
    total_changed = 0
    for html_path in html_files:
        fixes, warnings, changed = process_file(html_path, root, args.dry_run)
        total_fixes += fixes
        total_warnings += warnings
        if changed:
            total_changed += 1

    suffix = "（预览模式，未写入）" if args.dry_run else ""
    print(
        f"[DONE] 共修复 {total_fixes} 处引用，{total_warnings} 处警告，"
        f"涉及 {total_changed} 个文件{suffix}"
    )
    return 0 if total_warnings == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
