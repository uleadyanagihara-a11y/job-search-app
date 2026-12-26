#!/usr/bin/env python3
"""画面の骨組みの見直し（M2.5b）のビフォーアフター資料を組み立てる。

report-template.html の目印を画像の figure などに置き換えて、index.html を出す。

    <!--@compare KEY-->  今・案 A・案 B を、PC の段とスマートフォンの段に並べる
    <!--@group KEY-->    GROUPS に書いた組を並べる
    <!--@fact KEY-->     FACTS に書いた確認結果を入れる

画像の寸法は PNG から読む。公開に使う file の一覧（publish-files.json）も出す。
使い方: python3 build-report.py
"""

from __future__ import annotations

import html
import json
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent

TAG_TEXT = {'before': '今', 'a': '案 A', 'b': '案 B', 'c': '案 C'}

# 確認結果（lint・test・大きさ）。実行し直したら、ここを書き換えて組み立て直す。
FACTS = {
    'lint': '3 つとも成功。',
    'vitest': '書き直した後は、3 案とも 262 件が成功（企業担当者の案内の test を 1 件足した）。',
    'e2e': '書き直した後は、3 案とも 20 件が成功。',
    'size': (
        '<code>main</code> は JS 55.75 kB、CSS 12.89 kB。見本は、3 案すべてと切り替えの操作盤を含めて '
        'JS 57.83 kB、CSS 13.87 kB（+2.08 kB、+0.98 kB）。1 案に絞れば、これより小さくなる。'
    ),
}

# 今・案 A・案 B を並べる画面。notes は (案, 段) ごとのひとこと（無ければ出さない）。
COMPARE = {
    'login': {
        'label': 'ログイン',
        'notes': {
            ('before', 'pc'): 'Laravel のロゴの下に、フォームの card',
            ('a', 'pc'): '文字ロゴとひとことの説明。その下にフォームの card',
            ('b', 'pc'): '左に説明の面（文言は仮）、右にフォーム',
            ('before', 'sp'): 'PC と同じ並び',
            ('a', 'sp'): '文字ロゴ・説明・card を縦に並べる',
            ('b', 'sp'): '説明は上の帯に短くまとめる',
        },
    },
    'register': {
        'label': 'アカウント登録',
        'notes': {},
    },
    'home-seeker': {
        'label': 'ログイン後の最初の画面（求職者）',
        'notes': {
            ('before', 'pc'): '見出しの帯と「ログインしています。」だけ',
            ('a', 'pc'): '上のバーに文字ロゴと項目。あいさつと案内 3 つ',
            ('b', 'pc'): '左に navigation。本文は案 A と同じ',
            ('before', 'sp'): '見出しの帯と card が 1 つ',
            ('a', 'sp'): 'メニューのボタンは右上',
            ('b', 'sp'): 'メニューのボタンは左上',
        },
    },
    'home-company': {
        'label': 'ログイン後の最初の画面（企業担当者）',
        'notes': {
            ('before', 'pc'): '求職者と同じ画面。項目は「ダッシュボード」だけ',
            ('a', 'pc'): '企業担当者むけの案内 3 つ',
            ('b', 'pc'): '左に navigation。本文は案 A と同じ',
        },
    },
    'profile': {
        'label': 'プロフィール',
        'notes': {
            ('before', 'pc'): 'card が 3 つ縦に並ぶ',
            ('a', 'pc'): '1 枚の card。見出しが左、入力欄が右',
            ('b', 'pc'): '同じ形。本文の幅は案 A より狭い',
            ('before', 'sp'): 'card は画面の幅いっぱい',
            ('a', 'sp'): '1 枚の card を線で区切る',
            ('b', 'sp'): '案 A と同じ',
        },
    },
    'seeker-profile': {
        'label': '求職者プロフィール',
        'notes': {},
    },
    'menu-seeker': {
        'label': 'メニューを開いたとき（求職者）',
        'notes': {
            ('before', 'pc'): '右上の名前から下に開く',
            ('a', 'pc'): '今と同じく、右上の名前から下に開く',
            ('b', 'pc'): '左下の名前から上に開く',
            ('before', 'sp'): 'ボタンは右上',
            ('a', 'sp'): 'ボタンは右上。中身の並びは今と同じ',
            ('b', 'sp'): 'ボタンは左上。中身は案 A と同じ',
        },
    },
}

DEVICES = {
    'pc': {'suffix': 'desktop', 'name': 'PC', 'detail': '幅 1280px'},
    'sp': {'suffix': 'mobile', 'name': 'スマートフォン', 'detail': '幅 390px'},
}


def item(file: str, tag: str, note: str | None = None, *, tag_text: str | None = None, label: str | None = None) -> dict:
    """1 枚の画像。tag は札の色（before / a / b / c）、tag_text は札の文字、label は拡大表示で切り替える button の文字。"""
    text = tag_text or TAG_TEXT[tag]

    return {'file': file, 'tag': tag, 'tag_text': text, 'label': label or text, 'note': note}


# 上のどれにも当てはまらない組。title は拡大表示の見出し。
GROUPS = {
    'hero': {
        'title': 'ログイン後の最初の画面（求職者・PC）',
        'device': 'pc',
        'cols': 2,
        'extra_class': 'shots--hero',
        'eager': True,
        'items': [
            item('before/home-seeker-desktop.png', 'before'),
            item('a/home-seeker-desktop.png', 'a', tag_text='見直し後（案 A）', label='見直し後（案 A）'),
        ],
    },
    'c-pc': {
        'title': '案 C の画面（PC）',
        'device': 'pc',
        'cols': 3,
        'items': [
            item('c/login-desktop.png', 'c', 'ログイン前。案 A と同じ', label='ログイン前'),
            item('c/home-seeker-desktop.png', 'c', '求職者。案 A と同じ', label='求職者'),
            item('c/home-company-desktop.png', 'c', '企業担当者。案 B と同じ', label='企業担当者'),
        ],
    },
    'future-seeker-pc': {
        'title': '項目が増えたとき（求職者・PC）',
        'device': 'pc',
        'cols': 2,
        'items': [
            item('a-future/home-seeker-desktop.png', 'a', '6 項目が上のバーに並ぶ'),
            item('b-future/home-seeker-desktop.png', 'b', '6 項目が左に縦に並ぶ'),
        ],
    },
    'future-seeker-1024': {
        'title': '項目が増えたとき（求職者・幅 1024px）',
        'device': 'pc',
        'cols': 2,
        'items': [
            item('a-future/home-seeker-1024-desktop.png', 'a', 'バーがほぼいっぱいになる'),
            item('b-future/home-seeker-1024-desktop.png', 'b', '項目には余裕がある。本文の幅は 704px'),
        ],
    },
    'longname': {
        'title': '名前が長いとき（求職者・幅 1024px）',
        'device': 'pc',
        'cols': 2,
        'items': [
            item('a-longname/home-seeker-1024-desktop.png', 'a', '右上の名前を省略して表示する。項目には重ならない'),
            item('b-longname/home-seeker-1024-desktop.png', 'b', '左下の名前を省略して表示する'),
        ],
    },
    'future-company-pc': {
        'title': '項目が増えたとき（企業担当者・PC）',
        'device': 'pc',
        'cols': 2,
        'items': [
            item('a-future/home-company-desktop.png', 'a', '5 項目が上のバーに並ぶ'),
            item('b-future/home-company-desktop.png', 'b', '5 項目が左に縦に並ぶ'),
        ],
    },
    'future-sp': {
        'title': '項目が増えたとき（スマートフォン）',
        'device': 'sp',
        'cols': 4,
        'extra_class': 'shots--four',
        'items': [
            item('a-future/menu-seeker-mobile.png', 'a', '求職者', label='案 A・求職者'),
            item('b-future/menu-seeker-mobile.png', 'b', '求職者', label='案 B・求職者'),
            item('a-future/menu-company-mobile.png', 'a', '企業担当者', label='案 A・企業担当者'),
            item('b-future/menu-company-mobile.png', 'b', '企業担当者', label='案 B・企業担当者'),
        ],
    },
    'wide': {
        'title': '広い画面（求職者・幅 1920px）',
        'device': 'pc',
        'cols': 3,
        'items': [
            item('before/home-seeker-1920-desktop.png', 'before'),
            item('a/home-seeker-1920-desktop.png', 'a'),
            item('b/home-seeker-1920-desktop.png', 'b'),
        ],
    },
    'panel': {
        'title': '見本の切り替えの操作盤',
        'device': 'pc',
        'cols': 1,
        'extra_class': 'shots--single',
        'items': [
            item('panel/home-seeker-desktop.png', 'b', '右下が操作盤（案 B を表示しているところ）', label='操作盤'),
        ],
    },
}

used_files: list[str] = []


def png_size(file: str) -> tuple[int, int]:
    """PNG の寸法（pixel）。"""
    with (ROOT / file).open('rb') as handle:
        head = handle.read(24)

    if head[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError(f'PNG ではない: {file}')

    return struct.unpack('>II', head[16:24])


def esc(text: str) -> str:
    return html.escape(text, quote=True)


def render_group(key: str, group: dict) -> str:
    device = group['device']
    classes = ['shots', f'shots--{device}']

    if group.get('extra_class'):
        classes.append(group['extra_class'])

    lines = [f'<div class="{" ".join(classes)}" style="--cols: {group["cols"]}">']

    for entry in group['items']:
        file = entry['file']
        width, height = png_size(file)
        # 2 倍の解像度で撮っているので、CSS の大きさは半分。
        css_width, css_height = width // 2, height // 2
        alt = f'{entry["label"]}: {group["title"]}'
        loading = '' if group.get('eager') else ' loading="lazy"'

        if file not in used_files:
            used_files.append(file)

        lines.append('    <figure class="shot">')
        lines.append(f'        <div class="shot__tag"><span class="tag tag--{entry["tag"]}">{esc(entry["tag_text"])}</span></div>')
        lines.append(
            f'        <button type="button" class="shot__open" data-group="{esc(key)}" data-title="{esc(group["title"])}" '
            f'data-label="{esc(entry["label"])}" data-w="{css_width}">'
        )
        lines.append(
            f'            <img src="{esc(file)}" width="{css_width}" height="{css_height}" alt="{esc(alt)}"{loading} decoding="async">'
        )
        lines.append('            <span class="sr-only">を拡大表示</span>')
        lines.append('        </button>')

        if entry['note']:
            lines.append(f'        <figcaption>{esc(entry["note"])}</figcaption>')

        lines.append('    </figure>')

    lines.append('</div>')

    return '\n'.join(lines)


def render_compare(key: str) -> str:
    screen = COMPARE[key]
    parts = []

    for device, info in DEVICES.items():
        group = {
            'title': f'{screen["label"]}（{info["name"]}・{info["detail"]}）',
            'device': device,
            'cols': 3,
            'items': [
                item(f'{variant}/{key}-{info["suffix"]}.png', variant, screen['notes'].get((variant, device)))
                for variant in ('before', 'a', 'b')
            ],
        }

        parts.append(f'<h4 class="device">{esc(info["name"])} <span>{esc(info["detail"])}</span></h4>')
        parts.append(render_group(f'{key}-{device}', group))

    return '\n'.join(parts)


def indent(block: str, prefix: str) -> str:
    return '\n'.join(prefix + line if line else line for line in block.split('\n')).lstrip()


def main() -> int:
    template = (ROOT / 'report-template.html').read_text(encoding='utf-8')

    def replace(match: re.Match[str]) -> str:
        prefix, kind, key = match.group('indent'), match.group('kind'), match.group('key')

        if kind == 'compare':
            block = render_compare(key)
        elif kind == 'group':
            block = render_group(key, GROUPS[key])
        else:
            block = FACTS[key]

        return prefix + indent(block, prefix)

    page = re.sub(r'(?P<indent>[ \t]*)<!--@(?P<kind>compare|group|fact) (?P<key>[a-z0-9-]+)-->', replace, template)

    if '<!--@' in page:
        raise SystemExit('置き換えられなかった目印が残っている')

    (ROOT / 'index.html').write_text(page, encoding='utf-8')

    files = [{'as': 'index.html', 'path': str(ROOT / 'index.html')}]
    files += [{'as': file, 'path': str(ROOT / file)} for file in used_files]
    (ROOT / 'publish-files.json').write_text(json.dumps(files, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    total = sum((ROOT / file).stat().st_size for file in used_files)
    print(f'index.html: {len(page.encode("utf-8")) / 1024:.1f} KB')
    print(f'画像: {len(used_files)} 枚、合計 {total / 1024 / 1024:.2f} MB')

    return 0


if __name__ == '__main__':
    sys.exit(main())
