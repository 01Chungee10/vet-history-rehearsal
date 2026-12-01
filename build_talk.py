#!/usr/bin/env python3
"""Build the separate, content-first Korean spoken-script page.

Usage: python3 build_talk.py [--data au-cn-2026/talk.json] [--output talk.html]
Paths are relative to this script's directory unless absolute. No dependencies.
"""
from __future__ import annotations

import argparse
import html
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, urlsplit

ROOT = Path(__file__).resolve().parent


def esc(value: object) -> str:
    return html.escape(str(value), quote=True)


def clock(seconds: int) -> str:
    return f"{seconds // 60:02d}:{seconds % 60:02d}"


def duration(seconds: int) -> str:
    minutes, rest = divmod(seconds, 60)
    return (f"{minutes}분" if minutes else "") + (f" {rest}초" if rest and minutes else f"{rest}초" if rest else "")


def web_url(value: object) -> str | None:
    raw = str(value or "").strip()
    parts = urlsplit(raw)
    if parts.scheme.lower() in ("http", "https") and parts.netloc:
        return raw
    return None


class ReferenceMarkup(HTMLParser):
    """Preserve APA italics, never executable markup or attributes."""
    allowed = frozenset(("i", "em", "b", "strong"))

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list) -> None:
        if tag in self.allowed:
            self.parts.append(f"<{tag}>")

    def handle_endtag(self, tag: str) -> None:
        if tag in self.allowed:
            self.parts.append(f"</{tag}>")

    def handle_data(self, data: str) -> None:
        self.parts.append(esc(data))


def reference_markup(source: dict) -> str:
    if source.get("ref_html"):
        parser = ReferenceMarkup()
        parser.feed(str(source["ref_html"]))
        parser.close()
        return "".join(parser.parts)
    return esc(source.get("ref", source.get("id", "")))


def make_sources(slide: dict, sources: dict[str, dict]) -> str:
    items = []
    locs = slide.get("source_locs", {})
    if not isinstance(locs, dict):
        locs = {}
    for source_id in dict.fromkeys(slide.get("source_ids", [])):
        source = sources.get(source_id)
        if not source:
            raise ValueError(f"Unknown reference {source_id!r} on slide {slide['id']}")
        loc = locs.get(source_id)
        loc_html = f'<p class="source-location">확인 위치 · {esc(loc)}</p>' if loc else ""
        url = web_url(source.get("url"))
        url_html = f'<a class="source-url" href="{esc(url)}" target="_blank" rel="noopener noreferrer">{esc(url)}</a>' if url else ""
        items.append(f'<li><p>{reference_markup(source)}</p>{loc_html}{url_html}</li>')
    if not items:
        return ""
    return f'<details class="script-sources"><summary>발표 내용의 출처 <span>{len(items)}건</span></summary><ul>{"".join(items)}</ul></details>'


def make_video(slide: dict) -> str:
    video = slide.get("video")
    if not isinstance(video, dict) or not web_url(video.get("url")):
        return ""
    return f'''<aside class="video-note"><p class="note-label">선택 영상</p><a href="{esc(web_url(video['url']))}" target="_blank" rel="noopener noreferrer">{esc(video.get('title', '사례 영상 보기'))}</a><p>{esc(video.get('note', '영상 재생 시간은 40분 발표 배정에 포함되지 않습니다.'))}</p></aside>'''


def render(data: dict) -> str:
    slides = data["slides"]
    sources = {s["id"]: s for s in data.get("sources", [])}
    expected = int(data.get("total_seconds", 2400))
    total = sum(int(s["duration_seconds"]) for s in slides)
    if total != expected:
        raise ValueError(f"Timings total {total}s, expected {expected}s")
    if len({s["id"] for s in slides}) != len(slides):
        raise ValueError("Duplicate slide id")
    version = quote(str(data.get("version", "talk-20261202")), safe="-_.")
    title = data.get("title", "호주·중국 직업교육훈련의 역사")
    subtitle = data.get("subtitle", "산업인력의 양성과 교육기회 역사비교")
    toc = []
    sections = []
    elapsed = 0
    for slide in slides:
        sid = str(slide["id"])
        if not re.fullmatch(r"[0-9]{2}", sid):
            raise ValueError(f"Invalid slide id: {sid!r}")
        seconds = int(slide["duration_seconds"])
        if seconds <= 0 or not slide.get("paragraphs"):
            raise ValueError(f"Missing duration or speech for slide {sid}")
        end = elapsed + seconds
        label = f"{sid} · {slide['title']} · {duration(seconds)}"
        toc.append(f'<li><a href="#talk-{sid}" aria-label="{esc(label)}"><span class="toc-number">{sid}</span><span class="toc-title">{esc(slide["title"])}</span><span class="toc-time">{clock(seconds)}</span></a></li>')
        cue = f'<aside class="stage-cue"><span class="note-label">화면 짚기</span><p>{esc(slide["cue"])}</p></aside>' if slide.get("cue") else ""
        point = f'<p class="slide-point">{esc(slide["point"])}</p>' if slide.get("point") else ""
        paragraphs = "\n".join(f'<p>{esc(p)}</p>' for p in slide["paragraphs"])
        transition = f'<p class="transition">{esc(slide["transition"])}</p>' if slide.get("transition") else ""
        section = f'{esc(slide.get("section", "발표"))} · ' if slide.get("section") else ""
        sections.append(f'''<section class="talk-slide" id="talk-{sid}" data-slide="{sid}" aria-labelledby="title-{sid}">
  <header class="slide-heading"><div class="slide-kicker"><span>슬라이드 {sid}</span><span>{section}배정 {esc(duration(seconds))}</span></div><h2 id="title-{sid}">{esc(slide['title'])}</h2><p class="cumulative">발표 흐름 <span>{clock(elapsed)}–{clock(end)}</span></p></header>
  <div class="slide-body"><div class="slide-support">
    <figure class="slide-preview"><a href="exhibit/?v={version}#slide={sid}" aria-label="{sid}번 슬라이드 발표 화면 보기"><img src="au-cn-2026/slides/{sid}.jpg?v={version}" width="1600" height="900" loading="{'eager' if sid == '01' else 'lazy'}" decoding="async" alt="{esc(slide['title'])} 슬라이드"></a><figcaption><a href="index.html?v={version}#slide-{sid}">이 장의 상세 해설과 원문</a></figcaption></figure>
    {point}{cue}{make_video(slide)}
  </div><div class="spoken-column"><div class="spoken-label">발표 대본</div><div class="spoken-text">{paragraphs}\n{transition}</div>{make_sources(slide, sources)}</div></div>
</section>''')
        elapsed = end
    return f'''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="호주·중국 직업교육훈련의 역사 발표를 위한 40분 분량의 슬라이드별 구어체 대본과 발표 흐름"><title>40분 발표 대본 | 호주·중국 직업교육훈련사</title><link rel="stylesheet" href="au-cn-2026/talk.css?v={version}"><script src="au-cn-2026/talk.js?v={version}" defer></script></head>
<body data-total-seconds="{total}"><a class="skip-link" href="#scripts">대본 본문으로 이동</a>
<header class="page-hero" id="top"><div class="page-wrap hero-inner"><div><p class="eyebrow">2026-2 산업인력개발사 · 14주차 주제발표</p><p class="page-kind">40분 발표 대본</p><h1>{esc(title)}</h1><p class="subtitle">{esc(subtitle)}</p></div><div class="hero-meta"><strong>40<span>분</span></strong><p>슬라이드 {len(slides)}장<br>장별 설명과 연결 문장</p></div></div></header>
<nav class="reading-tools" aria-label="대본 읽기 도구"><div class="page-wrap tools-inner"><div class="page-links"><a href="index.html?v={version}">상세 해설·원문 자료</a><a href="viewer.html?v={version}">한 장씩 보기</a><a href="au-cn-2026/talk.txt?v={version}" download>대본 저장</a></div><div class="reading-options js-only"><div class="font-controls" role="group" aria-label="대본 글자 크기"><button id="fontSmaller" type="button" aria-label="대본 글자 작게">가−</button><output id="fontSize" aria-live="polite">20</output><button id="fontLarger" type="button" aria-label="대본 글자 크게">가+</button></div><button id="focusMode" type="button" aria-pressed="false">대본만 보기</button><button id="printScript" type="button">인쇄 / PDF</button></div></div></nav>
<div class="page-wrap"><div class="reading-intro"><p>장별 권장 시간을 합산한 40분 구성입니다. 실제 소요 시간은 말하기 속도와 화면 설명에 따라 달라집니다. 질의응답과 선택 영상 재생 시간은 별도입니다.</p><p class="cue-key">본문과 연결 문장은 그대로 읽고, ‘화면 짚기’는 발표 중 참고하세요.</p></div></div>
<div class="page-wrap page-layout"><aside class="sidebar" aria-label="목차와 발표 연습"><details class="contents" id="talkContents" open><summary>장별 대본 <span>{len(slides)}장 · 40분</span></summary><nav aria-label="슬라이드별 발표 대본"><ol>{''.join(toc)}</ol></nav></details><section class="rehearsal-clock js-only" aria-labelledby="clockTitle"><h2 id="clockTitle">발표 연습</h2><div class="clock-row"><output id="rehearsalTime" role="timer" aria-label="연습 경과 시간">00:00</output><span>/ 40:00</span></div><progress id="rehearsalProgress" max="{total}" value="0" aria-label="40분 대비 연습 경과"></progress><div class="clock-controls"><button id="timerToggle" type="button">시작</button><button id="timerReset" type="button" disabled>초기화</button></div><p id="timerStatus" role="status">준비되면 시작하세요.</p></section></aside>
<main class="script-main" id="scripts">{''.join(sections)}</main></div>
<footer class="page-footer page-wrap"><p>서울대학교 산업인력개발사 · 한충석</p><p><a href="#top">맨 위로</a><a href="index.html?v={version}">상세 해설·원문 자료로 돌아가기</a></p></footer><noscript><p class="noscript-note page-wrap">대본과 장별 목차는 그대로 이용할 수 있습니다. 인쇄는 브라우저의 인쇄 메뉴를 사용하세요.</p></noscript>
</body></html>'''


def export_text(data: dict) -> str:
    """Companion download: only presenter directions and the spoken script."""
    lines = [data.get("title", "호주·중국 직업교육훈련의 역사"), "40분 발표 대본", data.get("course", "산업인력개발사"), "발표: " + data.get("author", "한충석"), "", "장별 권장 시간을 합산한 40분 구성입니다. 실제 소요 시간은 말하기 속도와 화면 설명에 따라 달라집니다. 질의응답과 선택 영상 재생 시간은 별도입니다.", ""]
    elapsed = 0
    for s in data["slides"]:
        seconds = int(s["duration_seconds"])
        lines.extend([f"슬라이드 {s['id']} | {s['title']}", f"배정 {duration(seconds)} · {clock(elapsed)}–{clock(elapsed+seconds)}", ""])
        if s.get("cue"):
            lines.extend([f"[화면 짚기] {s['cue']}", ""])
        for p in s["paragraphs"]:
            lines.extend([str(p), ""])
        if s.get("transition"):
            lines.extend([str(s["transition"]), ""])
        video = s.get("video")
        if isinstance(video, dict) and web_url(video.get("url")):
            lines.extend([f"[선택 영상] {video.get('title','')}", str(video["url"]), str(video.get("note", "영상 재생 시간 별도")), ""])
        lines.extend(["—" * 24, ""])
        elapsed += seconds
    lines.extend(["장별 원문과 참고문헌", "https://01chungee10.github.io/vet-history-rehearsal/talk.html", "https://01chungee10.github.io/vet-history-rehearsal/", ""])
    return "\n".join(lines)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", default="au-cn-2026/talk.json")
    parser.add_argument("--output", default="talk.html")
    parser.add_argument("--no-text", action="store_true", help="Do not generate talk.txt")
    args = parser.parse_args()
    input_path = ROOT / args.data
    output_path = ROOT / args.output
    data = json.loads(input_path.read_text(encoding="utf-8"))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(render(data), encoding="utf-8")
    if not args.no_text:
        (output_path.parent / "au-cn-2026").mkdir(parents=True, exist_ok=True)
        (output_path.parent / "au-cn-2026" / "talk.txt").write_text(export_text(data), encoding="utf-8")
    print(json.dumps({"html": str(output_path), "slides": len(data["slides"]), "seconds": sum(int(s["duration_seconds"]) for s in data["slides"])}, ensure_ascii=False))


if __name__ == "__main__":
    main()
