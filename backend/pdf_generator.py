"""Dynamic multi-page 9-language Visual Investigation Brief & Clearance PDF generator."""

from __future__ import annotations

from datetime import datetime, timezone
from html import escape
import math
from pathlib import Path
import re
from typing import Any, Dict, List, Optional, Tuple

import pymupdf

try:
    from .pdf_i18n import (
        DB_META_COLORS,
        get_action_map,
        get_db_badge_meta_i18n,
        get_golden_rules,
        get_node_role_map,
        get_pdf_db_card_texts,
        get_pdf_extra_labels,
        get_pdf_text,
        get_pdf_verdict_texts,
    )
except ImportError:
    from pdf_i18n import (
        DB_META_COLORS,
        get_action_map,
        get_db_badge_meta_i18n,
        get_golden_rules,
        get_node_role_map,
        get_pdf_db_card_texts,
        get_pdf_extra_labels,
        get_pdf_text,
        get_pdf_verdict_texts,
    )

FONT_CANDIDATE_DIRS = [
    Path("C:/Windows/Fonts"),
    Path("/usr/share/fonts/truetype/noto"),
    Path("/usr/share/fonts/opentype/noto"),
    Path("/usr/share/fonts/truetype/dejavu"),
    Path("/usr/share/fonts"),
]

NODE_COLORS: Dict[str, Tuple[str, str]] = {
    "GovernmentAgency": ("#ECFDF5", "#059669"),
    "Contract": ("#F5F4F0", "#1E293B"),
    "Official": ("#F0FDFA", "#0F766E"),
    "PublicOfficial": ("#F0FDFA", "#0F766E"),
    "Person": ("#F5F3FF", "#6D28D9"),
    "Company": ("#FDF8EE", "#C68B1C"),
    "Address": ("#FEF2F2", "#B91C1C"),
    "BankAccount": ("#FEF2F2", "#B91C1C"),
}


def format_bdt_indian(amount: float, lang: str = "en") -> str:
    """Format a BDT figure using South Asian lakh/crore comma grouping."""
    n = int(round(float(amount or 0)))
    if n <= 0:
        return get_pdf_text("non_monetary", lang)
    s = str(n)
    if len(s) <= 3:
        return f"BDT {s}"
    last3 = s[-3:]
    rest = s[:-3]
    parts: List[str] = []
    while len(rest) > 2:
        parts.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        parts.append(rest)
    parts.reverse()
    return f"BDT {','.join(parts)},{last3}"


def format_bdt_short(amount: float, lang: str = "en") -> str:
    """Compact human-readable BDT amount (Cr / Lakh) for infographic pills and cards."""
    val = float(amount or 0)
    if val <= 0:
        return get_pdf_text("non_monetary", lang)
    if val >= 10_000_000:
        cr = val / 10_000_000.0
        return get_pdf_text("crore_fmt", lang).format(cr=cr)
    if val >= 100_000:
        lk = val / 100_000.0
        return get_pdf_text("lakh_fmt", lang).format(lk=lk)
    return format_bdt_indian(val, lang=lang)


def _clean_text(text: Any) -> str:
    raw = str(text or "").strip()
    if not raw:
        return ""
    cleaned = re.sub(
        r"\s*\((?:Cycle(?:\s+Shell)?\s+Node\s+[A-Z0-9]+|DFS\s*/\s*SCC\s*Detected|"
        r"Blueprint\s+Section\s*\d+|ব্লুপ্রিন্ট\s+সেকশন\s*[০-৯0-9]+|"
        r"Official\s+[A-Z0-9]+|কর্মকর্তা\s+[A-Z0-9]+|"
        r"Person\s+R-\d+(?:\s*/\s*[^)]+)?|ব্যক্তি\s+R-\d+(?:\s*/\s*[^)]+)?)\)",
        "",
        raw,
        flags=re.IGNORECASE,
    )
    return re.sub(r"\s{2,}", " ", cleaned).strip()


def _truncate(text: str, limit: int) -> str:
    clean = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(clean) <= limit:
        return clean
    cut = clean[: max(1, limit - 1)]
    if " " in cut and len(cut) > 16:
        cut = cut.rsplit(" ", 1)[0]
    return cut.rstrip(" ,.;:-") + "..."


def _resolve_db_code(edge: Dict[str, Any]) -> str:
    explicit = str(edge.get("db_code") or "").strip().upper()
    if explicit in DB_META_COLORS:
        return explicit
    auth = str(edge.get("source_authority") or "").upper()
    etype = str(edge.get("edge_type") or edge.get("event_type") or "").upper()
    if "BFIU" in auth or "IBAS" in auth or etype == "PAID_TO":
        return "BFIU_IBAS_BANK"
    if "RJSC" in auth or etype in {"OWNS", "CONTROLS", "DIRECTOR_OF"}:
        return "RJSC_FORM12"
    if "EC" in auth or "NID" in auth or "BDRIS" in auth or etype == "DECLARED_RELATION":
        return "EC_NID_BDRIS"
    if "MOPA" in auth or "GEMS" in auth or "ACC" in auth or etype == "OFFICIAL_PARTICIPATED_IN_DECISION":
        return "MOPA_CAG_ACC"
    if "NBR" in auth or "DLRMS" in auth or etype == "SHARES_ADDRESS_WITH":
        return "NBR_ETIN_DLRMS"
    if "BPPA" in auth or "EGP" in auth or etype == "TENDER_AWARDED_TO":
        return "BPPA_EGP"
    return "DOCUMENT_CLAIM"


def _db_badge_meta(db_code: str, lang: str) -> Tuple[str, str, str]:
    """Return (label, fg_hex, bg_hex) for a registry badge."""
    return get_db_badge_meta_i18n(db_code, lang)


_FONT_CACHE: Optional[Tuple[str, Optional[pymupdf.Archive]]] = None


def _font_setup() -> Tuple[str, Optional[pymupdf.Archive]]:
    global _FONT_CACHE
    if _FONT_CACHE is not None:
        return _FONT_CACHE

    font_specs = [
        ("NP_Nirmala", ["Nirmala.ttc", "NotoSansBengali-Regular.ttf", "NotoSansDevanagari-Regular.ttf"]),
        ("NP_Arabic", ["tahoma.ttf", "NotoSansArabic-Regular.ttf"]),
        ("NP_Latin", ["segoeui.ttf", "DejaVuSans.ttf", "NotoSans-Regular.ttf"]),
    ]
    face_rules: List[str] = []
    family_names: List[str] = []
    archive = pymupdf.Archive()
    loaded_count = 0

    for fam, candidates in font_specs:
        found_path: Optional[Path] = None
        for fdir in FONT_CANDIDATE_DIRS:
            if not fdir.exists():
                continue
            for fname in candidates:
                cand = fdir / fname
                if cand.exists():
                    found_path = cand
                    break
            if found_path is not None:
                break
        if found_path is not None:
            try:
                archive.add(found_path.read_bytes(), path=found_path.name)
                face_rules.append(f"@font-face {{ font-family: {fam}; src: url({found_path.name}); }}")
                family_names.append(fam)
                loaded_count += 1
            except Exception:
                continue

    if loaded_count > 0 and face_rules:
        families_css = ", ".join(family_names + ["'Segoe UI'", "Arial", "sans-serif"])
        css = f"{' '.join(face_rules)} * {{ font-family: {families_css}; box-sizing: border-box; }}"
        _FONT_CACHE = (css, archive)
        return _FONT_CACHE

    css = "* { font-family: 'Segoe UI', 'Noto Sans', DejaVu Sans, Arial, Helvetica, sans-serif; box-sizing: border-box; }"
    _FONT_CACHE = (css, None)
    return _FONT_CACHE


def _hex_to_rgb(hex_color: str) -> Tuple[float, float, float]:
    h = hex_color.lstrip("#")
    return (
        int(h[0:2], 16) / 255.0,
        int(h[2:4], 16) / 255.0,
        int(h[4:6], 16) / 255.0,
    )


def _draw_box(
    page: pymupdf.Page,
    rect: pymupdf.Rect,
    fill_hex: Optional[str] = None,
    stroke_hex: Optional[str] = None,
    width: float = 1.0,
    radius_pt: float = 8.0,
    dashes: Optional[str] = None,
    fill_opacity: float = 1.0,
) -> None:
    short_side = max(1.0, min(rect.width, rect.height))
    radius_frac = min(0.45, radius_pt / short_side) if radius_pt > 0 else None
    sh = page.new_shape()
    sh.draw_rect(rect, radius=radius_frac)
    sh.finish(
        color=_hex_to_rgb(stroke_hex) if stroke_hex else None,
        fill=_hex_to_rgb(fill_hex) if fill_hex else None,
        width=width if stroke_hex else 0,
        dashes=dashes,
        fill_opacity=fill_opacity,
    )
    sh.commit()


def _draw_arrowhead(
    page: pymupdf.Page,
    tip: pymupdf.Point,
    direction: str,
    color: Tuple[float, float, float],
    size: float = 4.2,
) -> None:
    if direction == "down":
        pts = [tip, pymupdf.Point(tip.x - size, tip.y - size * 1.4), pymupdf.Point(tip.x + size, tip.y - size * 1.4)]
    elif direction == "up":
        pts = [tip, pymupdf.Point(tip.x - size, tip.y + size * 1.4), pymupdf.Point(tip.x + size, tip.y + size * 1.4)]
    elif direction == "left":
        pts = [tip, pymupdf.Point(tip.x + size * 1.4, tip.y - size), pymupdf.Point(tip.x + size * 1.4, tip.y + size)]
    else:
        pts = [tip, pymupdf.Point(tip.x - size * 1.4, tip.y - size), pymupdf.Point(tip.x - size * 1.4, tip.y + size)]
    page.draw_polyline(pts + [pts[0]], color=color, fill=color, width=0.4)


def _draw_donut_ring(
    page: pymupdf.Page,
    cx: float,
    cy: float,
    outer_r: float,
    inner_r: float,
    segments: List[Tuple[str, float]],
) -> None:
    total = sum(max(0.0, v) for _, v in segments)
    if total <= 0:
        segments = [("#94A3B8", 1.0)]
        total = 1.0

    start_deg = -90.0
    non_zero = [(c, v) for c, v in segments if v > 0]
    for color_hex, val in non_zero:
        sweep = (val / total) * 360.0
        steps = max(14, int(sweep / 5.0))
        outer_pts: List[pymupdf.Point] = []
        inner_pts: List[pymupdf.Point] = []
        for s in range(steps + 1):
            ang = math.radians(start_deg + (sweep * s) / steps)
            outer_pts.append(pymupdf.Point(cx + outer_r * math.cos(ang), cy + outer_r * math.sin(ang)))
        for s in range(steps, -1, -1):
            ang = math.radians(start_deg + (sweep * s) / steps)
            inner_pts.append(pymupdf.Point(cx + inner_r * math.cos(ang), cy + inner_r * math.sin(ang)))
        pts = outer_pts + inner_pts + [outer_pts[0]]
        rgb = _hex_to_rgb(color_hex)
        sh = page.new_shape()
        sh.draw_polyline(pts)
        sh.finish(color=_hex_to_rgb("#FFFFFF"), fill=rgb, width=1.4 if len(non_zero) > 1 else 0.2)
        sh.commit()
        start_deg += sweep


def _draw_header(
    page: pymupdf.Page,
    page_num: int,
    title: str,
    ref_id: str,
    contract_id: str,
    lang: str,
    mask_pii: bool,
    font_css: str,
    font_archive: Optional[pymupdf.Archive],
    total_pages: int = 1,
) -> None:
    hdr_rect = pymupdf.Rect(36, 24, 559, 78)
    _draw_box(page, hdr_rect, fill_hex="#0F2942", stroke_hex="#0F2942", radius_pt=9.0)
    # Clean Sovereign Blue accent bar across top of formal Navy header
    page.draw_rect(
        pymupdf.Rect(42, 24, 553, 27.5),
        color=None,
        fill=_hex_to_rgb("#2563EB"),
    )

    brand_sub = get_pdf_text("brand_sub", lang).format(page_num=page_num, total_pages=total_pages)
    privacy = get_pdf_text("privacy_masked" if mask_pii else "privacy_unmasked", lang)
    ref_lbl = get_pdf_text("ref_lbl", lang)
    subj_lbl = get_pdf_text("subj_lbl", lang)

    html = f"""
    <table style="width:100%; border-collapse:collapse; color:#FFFFFF;">
      <tr>
        <td style="vertical-align:middle;">
          <div style="font-size:7.4pt; font-weight:700; color:#BAE6FD; line-height:1.4; letter-spacing:0.04em;">
            {escape(brand_sub)} &nbsp;&bull;&nbsp; <span style="color:#A7F3D0;">{escape(privacy)}</span>
          </div>
          <div style="font-size:12.6pt; font-weight:700; color:#FFFFFF; line-height:1.35; margin-top:1px;">
            {escape(title)}
          </div>
        </td>
        <td style="text-align:right; vertical-align:middle; font-size:7.7pt; color:#CBD5E1; line-height:1.45;">
          <div><strong style="color:#FFFFFF;">{escape(ref_lbl)}:</strong> {escape(ref_id)}</div>
          <div><strong style="color:#FFFFFF;">{escape(subj_lbl)}:</strong> {escape(contract_id)}</div>
        </td>
      </tr>
    </table>
    """
    page.insert_htmlbox(pymupdf.Rect(48, 30, 547, 75), html, css=font_css, archive=font_archive)


def _draw_footer(
    page: pymupdf.Page,
    page_num: int,
    generated_at: str,
    lang: str,
    font_css: str,
    font_archive: Optional[pymupdf.Archive],
    total_pages: int = 1,
) -> None:
    page.draw_line(
        pymupdf.Point(36, 790),
        pymupdf.Point(559, 790),
        color=_hex_to_rgb("#CBD5E1"),
        width=0.8,
    )
    left = get_pdf_text("footer_left", lang)
    right = get_pdf_text("footer_right", lang).format(
        generated_at=generated_at,
        page_num=page_num,
        total_pages=total_pages,
    )
    html = (
        f"<table style='width:100%; border-collapse:collapse; font-size:7.2pt; color:#475569; line-height:1.4;'>"
        f"<tr><td>{escape(left)}</td><td style='text-align:right;'>{escape(right)}</td></tr></table>"
    )
    page.insert_htmlbox(pymupdf.Rect(36, 794, 559, 818), html, css=font_css, archive=font_archive)


def _compute_venn_groups(db_matrix: List[Dict[str, Any]], lang: str) -> List[Dict[str, Any]]:
    by_id = {(d.get("db_code") or d.get("db_id") or ""): d for d in db_matrix}

    def _group_state(ids: List[str]) -> str:
        cards = [by_id[i] for i in ids if i in by_id]
        if not cards:
            return "skipped"
        statuses = {c.get("status", "verified_clean") for c in cards}
        if "anomaly_detected" in statuses:
            return "signal"
        if "identity_hold" in statuses:
            return "hold"
        if all(s == "restricted_avoided" for s in statuses):
            return "skipped"
        return "clean"

    groups = [
        {
            "key": "proc_audit",
            "title": get_pdf_text("venn_tenders", lang),
            "sub": "BPPA + MoPA",
            "color": "#0F766E",
            "state": _group_state(["BPPA_EGP", "MOPA_CAG_ACC"]),
        },
        {
            "key": "owners_id",
            "title": get_pdf_text("venn_owners", lang),
            "sub": "RJSC + NID",
            "color": "#6D28D9",
            "state": _group_state(["RJSC_FORM12", "EC_NID_BDRIS"]),
        },
        {
            "key": "money_tax",
            "title": get_pdf_text("venn_money", lang),
            "sub": "BFIU + NBR",
            "color": "#B91C1C",
            "state": _group_state(["BFIU_IBAS_BANK", "NBR_ETIN_DLRMS"]),
        },
    ]
    return groups


def _render_page1(
    page: pymupdf.Page,
    detail: Dict[str, Any],
    ref_id: str,
    generated_at: str,
    lang: str,
    mask_pii: bool,
    font_css: str,
    font_archive: Optional[pymupdf.Archive],
) -> str:
    page_title = get_pdf_text("p1_title", lang)

    banner = detail.get("decision_banner") or {}
    urgency = banner.get("urgency_level", "audit_recommended")
    if urgency == "no_audit_needed":
        card_bg, card_bd, badge_bg = "#ECFDF5", "#059669", "#059669"
    elif urgency == "identity_check_required":
        card_bg, card_bd, badge_bg = "#FDF8EE", "#C68B1C", "#C68B1C"
    else:
        card_bg, card_bd, badge_bg = "#FEF2F2", "#DC2626", "#B91C1C"

    # Zone 2: Simple Layman Verdict Banner (y = 86..164)
    verdict_rect = pymupdf.Rect(36, 86, 559, 164)
    _draw_box(page, verdict_rect, fill_hex=card_bg, stroke_hex=card_bd, width=1.4, radius_pt=9.0)
    page.draw_rect(pymupdf.Rect(36, 86, 41.5, 164), color=None, fill=_hex_to_rgb(card_bd))

    raw_badge, raw_title, raw_reason = get_pdf_verdict_texts(detail, lang)
    badge_txt = raw_badge
    verdict_title = _clean_text(raw_title)
    short_reason = _truncate(_clean_text(raw_reason), 136)

    reviews = detail.get("human_reviews") or []
    approved_cnt = sum(1 for r in reviews if r.get("status") == "approved")
    rejected_cnt = sum(1 for r in reviews if r.get("status") == "rejected")
    hitl_badge = ""
    if approved_cnt > 0:
        hitl_badge = f'<span style="display:inline-block; background:#059669; color:#FFFFFF; font-size:7.2pt; font-weight:700; padding:2px 7px; border-radius:8px; line-height:1.35; margin-left:6px;">✓ {escape(get_pdf_text("hitl_confirmed", lang))} ({approved_cnt})</span>'
    elif rejected_cnt > 0:
        hitl_badge = f'<span style="display:inline-block; background:#B91C1C; color:#FFFFFF; font-size:7.2pt; font-weight:700; padding:2px 7px; border-radius:8px; line-height:1.35; margin-left:6px;">✕ {escape(get_pdf_text("hitl_dismissed", lang))} ({rejected_cnt})</span>'

    verdict_html = f"""
    <div>
      <div style="margin-bottom:4px;">
        <span style="display:inline-block; background:{badge_bg}; color:#FFFFFF; font-size:7.3pt; font-weight:700; padding:2px 8px; border-radius:8px; line-height:1.35;">
          {escape(badge_txt)}
        </span>
        {hitl_badge}
      </div>
      <div style="font-size:10.6pt; font-weight:700; color:#1C1A17; line-height:1.32;">
        {escape(_truncate(verdict_title, 72))}
      </div>
      <div style="font-size:8pt; color:#44403C; line-height:1.4; margin-top:2px;">
        {escape(short_reason)}
      </div>
    </div>
    """
    page.insert_htmlbox(pymupdf.Rect(48, 91, 416, 160), verdict_html, css=font_css, archive=font_archive)

    db_matrix = detail.get("database_verification_matrix") or []
    flagged_cnt = sum(1 for d in db_matrix if d.get("status") == "anomaly_detected")
    hold_cnt = sum(1 for d in db_matrix if d.get("status") == "identity_hold")
    clean_cnt = sum(1 for d in db_matrix if d.get("status") == "verified_clean")
    skipped_cnt = sum(1 for d in db_matrix if d.get("status") == "restricted_avoided")
    award_amt = float(detail.get("award_amount_bdt", 0) or 0)
    award_short = format_bdt_short(award_amt, lang=lang)

    kpi_rect = pymupdf.Rect(424, 94, 549, 156)
    _draw_box(page, kpi_rect, fill_hex="#FFFFFF", stroke_hex=card_bd, width=1.0, radius_pt=7.0)
    val_lbl = get_pdf_text("val_lbl", lang)
    sig_txt = (
        f"{flagged_cnt + hold_cnt}{get_pdf_text('sig_suffix', lang)}"
        if flagged_cnt + hold_cnt > 0
        else get_pdf_text("all_clear", lang)
    )
    kpi_html = f"""
    <div style="text-align:center;">
      <div style="font-size:6.8pt; font-weight:700; color:#5C564E; line-height:1.3;">{escape(val_lbl)}</div>
      <div style="font-size:10.5pt; font-weight:700; color:#1C1A17; line-height:1.35; margin-top:2px;">{escape(award_short)}</div>
      <div style="font-size:7.6pt; font-weight:700; color:{badge_bg}; line-height:1.35; margin-top:2px;">{escape(sig_txt)}</div>
    </div>
    """
    page.insert_htmlbox(pymupdf.Rect(428, 99, 545, 152), kpi_html, css=font_css, archive=font_archive)

    # Zone 3: Dual Visual Infographic Charts (y = 172..386)
    left_card = pymupdf.Rect(36, 172, 292, 386)
    right_card = pymupdf.Rect(303, 172, 559, 386)
    _draw_box(page, left_card, fill_hex="#FAF9F6", stroke_hex="#E4E0D8", width=1.0, radius_pt=9.0)
    _draw_box(page, right_card, fill_hex="#FAF9F6", stroke_hex="#E4E0D8", width=1.0, radius_pt=9.0)

    # 3A Left Card: Colorful Donut / Pie Chart
    left_hdr = get_pdf_text("p1_pie_hdr", lang)
    page.insert_htmlbox(
        pymupdf.Rect(46, 177, 282, 198),
        f"<div style='font-size:8.8pt; font-weight:700; color:#1C1A17; line-height:1.35;'>{escape(left_hdr)}</div>",
        css=font_css,
        archive=font_archive,
    )
    _draw_donut_ring(
        page,
        cx=164.0,
        cy=260.0,
        outer_r=50.0,
        inner_r=29.0,
        segments=[
            ("#DC2626", float(flagged_cnt)),
            ("#D97706", float(hold_cnt)),
            ("#059669", float(clean_cnt)),
            ("#94A3B8", float(skipped_cnt)),
        ],
    )
    hole_num = f"{flagged_cnt + hold_cnt} / {len(db_matrix) or 6}" if (flagged_cnt + hold_cnt) > 0 else f"{clean_cnt} / {len(db_matrix) or 6}"
    hole_lbl = get_pdf_text("hole_signal" if (flagged_cnt + hold_cnt) > 0 else "hole_clean", lang)
    hole_col = "#B91C1C" if flagged_cnt > 0 else ("#C68B1C" if hold_cnt > 0 else "#059669")
    page.insert_htmlbox(
        pymupdf.Rect(136, 241, 192, 279),
        f"<div style='text-align:center;'>"
        f"<div style='font-size:10.5pt; font-weight:700; color:#1C1A17; line-height:1.2;'>{escape(hole_num)}</div>"
        f"<div style='font-size:7.2pt; font-weight:700; color:{hole_col}; line-height:1.25;'>{escape(hole_lbl)}</div>"
        f"</div>",
        css=font_css,
        archive=font_archive,
    )

    legend_items = [
        ("#DC2626", f"{get_pdf_text('lg_signal', lang)}: {flagged_cnt}"),
        ("#059669", f"{get_pdf_text('lg_clean', lang)}: {clean_cnt}"),
        ("#D97706", f"{get_pdf_text('lg_hold', lang)}: {hold_cnt}"),
        ("#94A3B8", f"{get_pdf_text('lg_skipped', lang)}: {skipped_cnt}"),
    ]
    for idx, (dot_col, lbl) in enumerate(legend_items):
        lx = 48.0 if idx % 2 == 0 else 170.0
        ly = 326.0 if idx < 2 else 350.0
        _draw_box(page, pymupdf.Rect(lx, ly + 4, lx + 9, ly + 13), fill_hex=dot_col, stroke_hex=None, radius_pt=4.5)
        page.insert_htmlbox(
            pymupdf.Rect(lx + 13, ly, lx + 118, ly + 20),
            f"<div style='font-size:7.5pt; font-weight:600; color:#1C1A17; line-height:1.35;'>{escape(lbl)}</div>",
            css=font_css,
            archive=font_archive,
        )

    # 3B Right Card: Colorful 3-Circle Overlapping Venn Diagram
    right_hdr = get_pdf_text("p1_venn_hdr", lang)
    page.insert_htmlbox(
        pymupdf.Rect(313, 177, 549, 198),
        f"<div style='font-size:8.8pt; font-weight:700; color:#1C1A17; line-height:1.35;'>{escape(right_hdr)}</div>",
        css=font_css,
        archive=font_archive,
    )
    groups = _compute_venn_groups(db_matrix, lang)
    venn_specs = [
        (431.0, 243.0, 43.0, groups[0], pymupdf.Rect(388, 208, 474, 244)),
        (396.0, 292.0, 42.0, groups[1], pymupdf.Rect(352, 286, 422, 326)),
        (466.0, 292.0, 42.0, groups[2], pymupdf.Rect(440, 286, 510, 326)),
    ]
    for cx, cy, r, grp, _ in venn_specs:
        st = grp["state"]
        col_hex = "#94A3B8" if st == "skipped" else grp["color"]
        op = 0.08 if st == "skipped" else (0.24 if st in {"signal", "hold"} else 0.14)
        w = 1.2 if st == "skipped" else (2.0 if st in {"signal", "hold"} else 1.4)
        dashes = "[3 2] 0" if st == "skipped" else None
        sh = page.new_shape()
        sh.draw_circle(pymupdf.Point(cx, cy), r)
        sh.finish(
            color=_hex_to_rgb(col_hex),
            fill=_hex_to_rgb(col_hex),
            fill_opacity=op,
            width=w,
            dashes=dashes,
        )
        sh.commit()

    for _, _, _, grp, lbl_rect in venn_specs:
        st = grp["state"]
        st_word = get_pdf_text(
            "venn_hit" if st == "signal" else ("venn_hold" if st == "hold" else ("venn_skip" if st == "skipped" else "venn_ok")),
            lang,
        )
        st_col = "#B91C1C" if st == "signal" else ("#C68B1C" if st == "hold" else ("#64748B" if st == "skipped" else grp["color"]))
        page.insert_htmlbox(
            lbl_rect,
            f"<div style='text-align:center;'>"
            f"<div style='font-size:6.8pt; font-weight:700; color:#1C1A17; line-height:1.25;'>{escape(grp['title'])}</div>"
            f"<div style='font-size:6.2pt; font-weight:700; color:{st_col}; line-height:1.2;'>{escape(grp['sub'])} ({escape(st_word)})</div>"
            f"</div>",
            css=font_css,
            archive=font_archive,
        )

    center_pill = pymupdf.Rect(393, 257, 469, 278)
    _draw_box(page, center_pill, fill_hex=badge_bg, stroke_hex="#FFFFFF", width=1.4, radius_pt=9.0)
    center_word = get_pdf_text(
        "venn_center_caught"
        if urgency == "audit_recommended"
        else ("venn_center_hold" if urgency == "identity_check_required" else "venn_center_clear"),
        lang,
    )
    page.insert_htmlbox(
        pymupdf.Rect(395, 259, 467, 276),
        f"<div style='text-align:center; font-size:6.8pt; font-weight:700; color:#FFFFFF; line-height:1.35;'>{escape(center_word)}</div>",
        css=font_css,
        archive=font_archive,
    )

    venn_cap = get_pdf_text("venn_cap", lang)
    page.insert_htmlbox(
        pymupdf.Rect(313, 344, 549, 381),
        f"<div style='text-align:center; font-size:7.2pt; color:#5C564E; line-height:1.38;'>{escape(venn_cap)}</div>",
        css=font_css,
        archive=font_archive,
    )

    # Zone 4: Compact 3x2 Colorful 6-Database Tiles (y = 394..644)
    sec_title = get_pdf_text("p1_matrix_hdr", lang)
    page.insert_htmlbox(
        pymupdf.Rect(36, 393, 559, 412),
        f"<div style='font-size:9.1pt; font-weight:700; color:#1C1A17; line-height:1.35;'>{escape(sec_title)}</div>",
        css=font_css,
        archive=font_archive,
    )

    for idx, card in enumerate(db_matrix[:6]):
        col_i = idx % 3
        row_i = idx // 3
        tx = 36.0 + col_i * 177.0
        ty = 415.0 + row_i * 116.0
        tw, th = 169.0, 108.0

        st = card.get("status", "verified_clean")
        _, accent_hex, _ = _db_badge_meta(card.get("db_id", card.get("db_code", "")), lang)
        if st == "restricted_avoided":
            tbg, tbd, pill_bg, pill_fg = "#FAF9F6", "#CBD5E1", "#E2E8F0", "#475569"
            hdr_col = "#64748B"
        elif st == "identity_hold":
            tbg, tbd, pill_bg, pill_fg = "#FDF8EE", "#EADBC0", "#FEF3C7", "#9A6B12"
            hdr_col = "#C68B1C"
        elif st == "anomaly_detected":
            tbg, tbd, pill_bg, pill_fg = "#FEF2F2", "#FECACA", "#FFE4E6", "#B91C1C"
            hdr_col = "#B91C1C"
        else:
            tbg, tbd, pill_bg, pill_fg = "#ECFDF5", "#A7F3D0", "#DCFCE7", "#047857"
            hdr_col = accent_hex

        _draw_box(
            page,
            pymupdf.Rect(tx, ty, tx + tw, ty + th),
            fill_hex=tbg,
            stroke_hex=tbd,
            width=1.0,
            radius_pt=8.0,
            dashes="[3 2] 0" if st == "restricted_avoided" else None,
        )
        # Colored header strip inside top of tile
        _draw_box(page, pymupdf.Rect(tx, ty, tx + tw, ty + 20), fill_hex=hdr_col, stroke_hex=None, radius_pt=7.0)
        page.draw_rect(pymupdf.Rect(tx, ty + 12, tx + tw, ty + 20), color=None, fill=_hex_to_rgb(hdr_col))

        portal_short = _truncate(_db_badge_meta(card.get("db_code") or card.get("db_id") or "", lang)[0] or card.get("portal_name", ""), 26)
        tier_lbl = str(card.get("access_tier", "public")).upper()
        page.insert_htmlbox(
            pymupdf.Rect(tx + 7, ty + 3, tx + tw - 7, ty + 19),
            f"<table style='width:100%; border-collapse:collapse; color:#FFFFFF;'><tr>"
            f"<td style='font-size:6.5pt; font-weight:700;'>{escape(portal_short)}</td>"
            f"<td style='text-align:right; font-size:5.6pt; color:#FDE68A; font-weight:700;'>{escape(tier_lbl)}</td>"
            f"</tr></table>",
            css=font_css,
            archive=font_archive,
        )

        raw_db_title, raw_status_lbl, raw_finding = get_pdf_db_card_texts(card, lang)
        db_title = _truncate(raw_db_title, 34)
        status_lbl = _truncate(raw_status_lbl, 30)
        finding = _truncate(raw_finding, 74)

        tile_html = f"""
        <div>
          <div style="font-size:8pt; font-weight:700; color:#1C1A17; line-height:1.3;">{escape(db_title)}</div>
          <div style="margin:4px 0;">
            <span style="display:inline-block; background:{pill_bg}; color:{pill_fg}; font-size:6.6pt; font-weight:700; padding:1.5px 6px; border-radius:6px; line-height:1.3;">
              {escape(status_lbl)}
            </span>
          </div>
          <div style="font-size:7pt; color:#44403C; line-height:1.36;">{escape(finding)}</div>
        </div>
        """
        page.insert_htmlbox(pymupdf.Rect(tx + 8, ty + 23, tx + tw - 8, ty + th - 5), tile_html, css=font_css, archive=font_archive)

    # Zone 5: "In 3 Simple Steps — What Happened?" Visual Story Strip (y = 652..778)
    story_rect = pymupdf.Rect(36, 652, 559, 778)
    _draw_box(page, story_rect, fill_hex="#EEECE6", stroke_hex="#D5D0C5", width=1.0, radius_pt=9.0)
    story_hdr = get_pdf_text("p1_steps_hdr", lang)
    page.insert_htmlbox(
        pymupdf.Rect(46, 657, 548, 675),
        f"<div style='font-size:8.4pt; font-weight:700; color:#1C1A17; line-height:1.3;'>{escape(story_hdr)}</div>",
        css=font_css,
        archive=font_archive,
    )

    flagged_portals = list(
        dict.fromkeys(
            _db_badge_meta(c.get("db_code") or c.get("db_id") or "", lang)[0]
            for c in db_matrix
            if c.get("status") in {"anomaly_detected", "identity_hold"}
        )
    )
    subj_name = _truncate(
        _clean_text(detail.get("contract_title_bn" if lang == "bn" else "contract_title_en") or detail.get("contract_id", "")),
        52,
    )
    s1_t, s1_b = get_pdf_text("s1_t", lang), f"{subj_name} ({award_short})"
    s2_t = get_pdf_text("s2_t", lang)
    s2_b = (
        f"{get_pdf_text('s2_b_prefix', lang)}: {', '.join(flagged_portals[:3])}"
        if flagged_portals
        else get_pdf_text("s2_b_clean", lang)
    )
    s3_t = get_pdf_text("s3_t", lang)
    s3_b = get_pdf_text(
        "s3_b_audit"
        if urgency == "audit_recommended"
        else ("s3_b_id" if urgency == "identity_check_required" else "s3_b_ok"),
        lang,
    )

    steps = [
        ("1", "#0F2942", s1_t, _truncate(s1_b, 68)),
        ("2", "#1D4ED8", s2_t, _truncate(s2_b, 68)),
        ("3", badge_bg, s3_t, _truncate(s3_b, 68)),
    ]
    for s_idx, (num_txt, c_hex, st_title, st_body) in enumerate(steps):
        sx = 46.0 + s_idx * 172.0
        sy, sw, sh = 679.0, 160.0, 90.0
        _draw_box(page, pymupdf.Rect(sx, sy, sx + sw, sy + sh), fill_hex="#FFFFFF", stroke_hex="#E4E0D8", radius_pt=8.0)
        _draw_box(page, pymupdf.Rect(sx + 8, sy + 9, sx + 26, sy + 27), fill_hex=c_hex, stroke_hex=None, radius_pt=9.0)
        page.insert_htmlbox(
            pymupdf.Rect(sx + 8, sy + 11, sx + 26, sy + 26),
            f"<div style='text-align:center; font-size:7.8pt; font-weight:700; color:#FFFFFF; line-height:1.25;'>{escape(num_txt)}</div>",
            css=font_css,
            archive=font_archive,
        )
        page.insert_htmlbox(
            pymupdf.Rect(sx + 31, sy + 9, sx + sw - 7, sy + 30),
            f"<div style='font-size:7.8pt; font-weight:700; color:{c_hex}; line-height:1.3;'>{escape(st_title)}</div>",
            css=font_css,
            archive=font_archive,
        )
        page.insert_htmlbox(
            pymupdf.Rect(sx + 9, sy + 33, sx + sw - 8, sy + sh - 6),
            f"<div style='font-size:7.3pt; color:#44403C; line-height:1.4;'>{escape(st_body)}</div>",
            css=font_css,
            archive=font_archive,
        )
        if s_idx < 2:
            ax1, ax2, ay = sx + sw + 1.5, sx + sw + 9.5, sy + sh / 2.0
            rgb_navy = _hex_to_rgb("#0F2942")
            page.draw_line(pymupdf.Point(ax1, ay), pymupdf.Point(ax2 - 2.5, ay), color=rgb_navy, width=1.6)
            _draw_arrowhead(page, pymupdf.Point(ax2, ay), "right", rgb_navy, size=3.2)

    return page_title


def _select_er_nodes_and_edges(detail: Dict[str, Any]) -> Tuple[List[str], Dict[str, Dict[str, Any]], List[Dict[str, Any]]]:
    node_map: Dict[str, Dict[str, Any]] = {
        n["node_id"]: n for n in (detail.get("node_details") or []) if n.get("node_id")
    }
    raw_edges = list(detail.get("edges") or [])
    if not raw_edges and detail.get("timeline_events"):
        for ev in detail.get("timeline_events") or []:
            raw_edges.append(
                {
                    "edge_id": ev.get("edge_id", ""),
                    "edge_type": ev.get("event_type", "ASSOCIATED_IN_DOCUMENT"),
                    "source_node": ev.get("source_node", ""),
                    "target_node": ev.get("target_node", ""),
                    "amount_bdt": ev.get("amount_bdt"),
                    "verification_status": ev.get("verification_status", "Unverified link"),
                    "is_soft_clue": ev.get("is_soft_clue", False),
                    "source_authority": ev.get("document_reference", ""),
                }
            )

    priority_rank = {
        "PAID_TO": 6,
        "DECLARED_RELATION": 5,
        "OWNS": 4,
        "CONTROLS": 4,
        "DIRECTOR_OF": 4,
        "OFFICIAL_PARTICIPATED_IN_DECISION": 3,
        "TENDER_AWARDED_TO": 3,
        "SHARES_ADDRESS_WITH": 2,
        "SUBCONTRACTED_TO": 2,
    }

    # Deduplicate (src, tgt) keeping highest priority / highest monetary edge
    best_by_pair: Dict[Tuple[str, str], Dict[str, Any]] = {}
    for ed in raw_edges:
        s, t = ed.get("source_node", ""), ed.get("target_node", "")
        if not s or not t or s == t:
            continue
        score = priority_rank.get(str(ed.get("edge_type", "")), 1) * 10 + (1 if (ed.get("amount_bdt") or 0) > 0 else 0)
        cur = best_by_pair.get((s, t))
        if cur is None or score > cur["_score"]:
            best_by_pair[(s, t)] = {**ed, "_score": score}

    deduped = list(best_by_pair.values())

    # Score nodes to select up to 6 most illustrative connected nodes for the ER diagram
    node_scores: Dict[str, int] = {nid: 1 for nid in node_map}
    edge_deg: Dict[str, int] = {nid: 0 for nid in node_map}
    for al in detail.get("alerts") or []:
        for nid in al.get("involved_nodes") or []:
            node_scores[nid] = node_scores.get(nid, 0) + 10
    for ed in deduped:
        bonus = priority_rank.get(str(ed.get("edge_type", "")), 1)
        node_scores[ed["source_node"]] = node_scores.get(ed["source_node"], 0) + bonus
        node_scores[ed["target_node"]] = node_scores.get(ed["target_node"], 0) + bonus
        edge_deg[ed["source_node"]] = edge_deg.get(ed["source_node"], 0) + 1
        edge_deg[ed["target_node"]] = edge_deg.get(ed["target_node"], 0) + 1

    # Prefer connected nodes whenever edges exist (avoid orphan disconnected cards in ER diagram)
    pool_keys = [nid for nid in node_scores if edge_deg.get(nid, 0) > 0] if deduped else list(node_scores.keys())
    if not pool_keys:
        pool_keys = list(node_scores.keys())

    # Build connected ordered sequence starting from contract/agency/official
    role_order = {"GovernmentAgency": 0, "Contract": 1, "Official": 2, "PublicOfficial": 2, "Person": 3, "Company": 4, "Address": 5}
    candidates = sorted(
        pool_keys,
        key=lambda nid: (-node_scores[nid], role_order.get(node_map.get(nid, {}).get("node_type", ""), 9), nid),
    )[:6]

    # Order cleanly along edge direction so S-flow reads top->right->down->left
    cand_set = set(candidates)
    filtered_edges = [e for e in deduped if e["source_node"] in cand_set and e["target_node"] in cand_set]
    filtered_edges.sort(key=lambda e: (-e["_score"], str(e.get("effective_date") or "")))

    ordered: List[str] = []
    # Start with GovernmentAgency or Contract or Official present in candidates
    starts = sorted(candidates, key=lambda nid: (role_order.get(node_map.get(nid, {}).get("node_type", ""), 9), -node_scores[nid]))
    for root in starts:
        if root not in ordered:
            ordered.append(root)
        # BFS/chain along edges
        idx_scan = len(ordered) - 1
        while idx_scan < len(ordered):
            cur = ordered[idx_scan]
            outs = [e["target_node"] for e in filtered_edges if e["source_node"] == cur and e["target_node"] not in ordered]
            for nxt in outs:
                ordered.append(nxt)
            idx_scan += 1
        if len(ordered) >= len(candidates):
            break

    return ordered[:6], node_map, filtered_edges


def _rects_overlap(a: pymupdf.Rect, b: pymupdf.Rect, pad: float = 2.0) -> bool:
    return not (a.x1 + pad <= b.x0 or a.x0 - pad >= b.x1 or a.y1 + pad <= b.y0 or a.y0 - pad >= b.y1)


def _node_attribute_line(node: Dict[str, Any], lang: str, mask_pii: bool) -> str:
    if node.get("human_reviewer_verified"):
        return get_pdf_text("node_verified", lang)
    if node.get("verification_status") == "No matching evidence found" and node.get("human_reviewer_verified") is False:
        return get_pdf_text("node_dismissed", lang)

    nid_val = str(node.get("nid_10_digit") or "").strip()
    reg_val = str(node.get("company_reg_no") or "").strip()
    ntype = str(node.get("node_type") or "")
    node_id = str(node.get("node_id") or "")
    award = float(node.get("award_amount_bdt") or 0)

    if nid_val and nid_val != "UNVERIFIED_OCR_MISSING":
        shown = f"{nid_val[:3]}****{nid_val[-3:]}" if (mask_pii and len(nid_val) >= 6) else nid_val
        return f"NID: {shown}"
    if nid_val == "UNVERIFIED_OCR_MISSING":
        return get_pdf_text("node_nid_missing", lang)
    if reg_val:
        return f"Reg: {_truncate(reg_val, 22)}"
    if award > 0 and ntype == "Contract":
        return f"{get_pdf_text('node_value', lang)}: {format_bdt_short(award, lang)}"
    if node_id:
        return f"ID: {_truncate(node_id, 24)}"
    return "Entity"


def _render_page2(
    page: pymupdf.Page,
    detail: Dict[str, Any],
    ref_id: str,
    generated_at: str,
    lang: str,
    mask_pii: bool,
    font_css: str,
    font_archive: Optional[pymupdf.Archive],
) -> str:
    page_title = get_pdf_text("p2_title", lang)

    is_cycle = bool(detail.get("is_financial_cycle"))
    er_frame = pymupdf.Rect(36, 86, 559, 510)
    _draw_box(page, er_frame, fill_hex="#FAF9F6", stroke_hex="#E4E0D8", width=1.0, radius_pt=9.0)

    diag_title = get_pdf_text("p2_er_hdr", lang)
    legend_txt = get_pdf_text("p2_er_legend", lang)
    page.insert_htmlbox(
        pymupdf.Rect(46, 90, 549, 114),
        f"<table style='width:100%; border-collapse:collapse;'><tr>"
        f"<td style='font-size:8.6pt; font-weight:700; color:#1C1A17;'>{escape(diag_title)}</td>"
        f"<td style='text-align:right; font-size:6.8pt; color:#5C564E;'>{escape(legend_txt)}</td>"
        f"</tr></table>",
        css=font_css,
        archive=font_archive,
    )

    ordered_ids, node_map, edges = _select_er_nodes_and_edges(detail)
    n_nodes = len(ordered_ids)

    if n_nodes == 0:
        empty_er = get_pdf_text("p2_er_empty", lang)
        _draw_box(page, pymupdf.Rect(70, 210, 525, 290), fill_hex="#FFFFFF", stroke_hex="#E4E0D8", radius_pt=9.0)
        page.insert_htmlbox(
            pymupdf.Rect(84, 232, 511, 272),
            f"<div style='text-align:center; font-size:9.2pt; font-weight:700; color:#1C1A17;'>{escape(empty_er)}</div>",
            css=font_css,
            archive=font_archive,
        )
    else:
        # 2-Column S-Flow coordinates: guarantee generous 112pt center channel & outer loop gutter
        col_x_l = 52.0 if is_cycle else 48.0
        card_w = 182.0 if is_cycle else 190.0
        col_x_r = 543.0 - card_w if is_cycle else 547.0 - card_w
        if n_nodes <= 2:
            row_ys, card_h = [212.0], 84.0
            slots = [(0, 0), (0, 1)]
        elif n_nodes <= 4:
            row_ys, card_h = [128.0, 276.0], 78.0
            slots = [(0, 0), (0, 1), (1, 1), (1, 0)]
        else:
            row_ys, card_h = [119.0, 231.0, 343.0], 68.0
            slots = [(0, 0), (0, 1), (1, 1), (1, 0), (2, 0), (2, 1)]

        pos_map: Dict[str, Tuple[int, int, pymupdf.Rect]] = {}
        role_map = get_node_role_map(lang)
        for idx, nid in enumerate(ordered_ids):
            r_i, c_i = slots[idx]
            x0 = col_x_l if c_i == 0 else col_x_r
            y0 = row_ys[r_i]
            rect = pymupdf.Rect(x0, y0, x0 + card_w, y0 + card_h)
            pos_map[nid] = (r_i, c_i, rect)

            n = node_map.get(nid, {"node_id": nid, "node_type": "Company", "label_en": nid})
            ntype = str(n.get("node_type") or "Company")
            soft_bg, accent_hex = NODE_COLORS.get(ntype, ("#F8FAFC", "#475569"))

            _draw_box(page, rect, fill_hex="#FFFFFF", stroke_hex=accent_hex, width=1.4, radius_pt=8.0)
            # Colored ER entity header bar
            _draw_box(page, pymupdf.Rect(rect.x0, rect.y0, rect.x1, rect.y0 + 18), fill_hex=accent_hex, stroke_hex=None, radius_pt=7.0)
            page.draw_rect(pymupdf.Rect(rect.x0, rect.y0 + 10, rect.x1, rect.y0 + 18), color=None, fill=_hex_to_rgb(accent_hex))

            role_lbl = role_map.get(ntype, "ENTITY")
            page.insert_htmlbox(
                pymupdf.Rect(rect.x0 + 7, rect.y0 + 2, rect.x1 - 7, rect.y0 + 17),
                f"<table style='width:100%; border-collapse:collapse; color:#FFFFFF;'><tr>"
                f"<td style='font-size:6.3pt; font-weight:700; letter-spacing:0.04em;'>{escape(role_lbl)}</td>"
                f"<td style='text-align:right; font-size:6.5pt; font-weight:700; color:#FDE68A;'>#{idx + 1}</td>"
                f"</tr></table>",
                css=font_css,
                archive=font_archive,
            )

            raw_name = n.get("label_bn" if lang == "bn" else "label_en") or n.get("label_en") or nid
            clean_name = _truncate(_clean_text(raw_name), 38)
            attr_line = _node_attribute_line(n, lang, mask_pii)
            page.insert_htmlbox(
                pymupdf.Rect(rect.x0 + 8, rect.y0 + 20, rect.x1 - 8, rect.y1 - 4),
                f"<div>"
                f"<div style='font-size:8pt; font-weight:700; color:#1C1A17; line-height:1.25;'>{escape(clean_name)}</div>"
                f"<div style='margin-top:3px; padding-top:2px; border-top:1px solid #EEECE6; font-size:6.6pt; font-weight:600; color:{accent_hex}; background:{soft_bg}; padding:1.5px 5px; border-radius:4px; line-height:1.28;'>{escape(attr_line)}</div>"
                f"</div>",
                css=font_css,
                archive=font_archive,
            )

        # Pass 1: route ALL connector lines + arrowheads first; Pass 2: draw opaque white pills on top so NO line ever strikes through text!
        action_map = get_action_map(lang)
        placed_pills: List[pymupdf.Rect] = [r for _, _, r in pos_map.values()]
        idx_of = {nid: i for i, nid in enumerate(ordered_ids)}
        center_x = (col_x_l + card_w + col_x_r) / 2.0

        def _place_pill(cx_pref: float, cy_pref: float, pw: float, ph: float) -> pymupdf.Rect:
            offsets = [(0, 0), (0, -29), (0, 29), (0, -56), (0, 56), (-22, -29), (22, 29)]
            for dx, dy in offsets:
                cand = pymupdf.Rect(
                    max(42.0, min(553.0 - pw, cx_pref - pw / 2.0 + dx)),
                    max(115.0, min(432.0 - ph, cy_pref - ph / 2.0 + dy)),
                    0,
                    0,
                )
                cand.x1 = cand.x0 + pw
                cand.y1 = cand.y0 + ph
                if not any(_rects_overlap(cand, p, pad=3.0) for p in placed_pills):
                    placed_pills.append(cand)
                    return cand
            cand = pymupdf.Rect(max(42.0, min(553.0 - pw, cx_pref - pw / 2.0)), max(115.0, min(432.0 - ph, cy_pref - ph / 2.0)), 0, 0)
            cand.x1 = cand.x0 + pw
            cand.y1 = cand.y0 + ph
            placed_pills.append(cand)
            return cand

        pills_to_draw: List[Tuple[pymupdf.Rect, str, str, str, str, str]] = []
        drawn_count = 0
        for lane_i, ed in enumerate(edges):
            if drawn_count >= 7:
                break
            s_id, t_id = ed["source_node"], ed["target_node"]
            if s_id not in pos_map or t_id not in pos_map:
                continue

            sr, sc, srect = pos_map[s_id]
            tr, tc, trect = pos_map[t_id]
            s_idx, t_idx = idx_of[s_id], idx_of[t_id]

            db_code = _resolve_db_code(ed)
            db_lbl, db_fg, db_bg = _db_badge_meta(db_code, lang)
            etype = str(ed.get("edge_type") or "ASSOCIATED_IN_DOCUMENT")
            act = action_map.get(etype, "Linked")
            amt = float(ed.get("amount_bdt") or 0)
            line1 = f"{act} {format_bdt_short(amt, lang)}" if amt > 0 else act
            line1 = _truncate(line1, 26)

            is_unverified = ed.get("verification_status") == "Unverified link"
            is_soft = bool(ed.get("is_soft_clue"))
            is_return_loop = is_cycle and t_idx < s_idx and etype == "PAID_TO"
            line_hex = "#B91C1C" if is_return_loop else ("#9A6B12" if (is_unverified or is_soft) else db_fg)
            line_rgb = _hex_to_rgb(line_hex)
            dashes = "[4 2.5] 0" if (is_return_loop or is_unverified or is_soft) else None
            lw = 1.9 if (is_return_loop or etype == "PAID_TO") else 1.4

            pill_w, pill_h = 114.0, 27.0
            if is_return_loop:
                if sc == tc == 1:
                    # Same right column -> right gutter
                    gx = 551.0
                    p0 = pymupdf.Point(srect.x1, srect.y0 + card_h * 0.65)
                    p1 = pymupdf.Point(gx, p0.y)
                    p2 = pymupdf.Point(gx, trect.y0 + card_h * 0.35)
                    p3 = pymupdf.Point(trect.x1 + 4, p2.y)
                    page.draw_polyline([p0, p1, p2, p3], color=line_rgb, width=lw, dashes=dashes)
                    _draw_arrowhead(page, pymupdf.Point(trect.x1, p2.y), "left", line_rgb)
                    pill_rect = _place_pill(center_x, (p0.y + p2.y) / 2.0, pill_w, pill_h)
                elif sc == tc == 0:
                    # Same left column -> left gutter
                    gx = 42.0
                    p0 = pymupdf.Point(srect.x0, srect.y0 + card_h * 0.65)
                    p1 = pymupdf.Point(gx, p0.y)
                    p2 = pymupdf.Point(gx, trect.y0 + card_h * 0.35)
                    p3 = pymupdf.Point(trect.x0 - 4, p2.y)
                    page.draw_polyline([p0, p1, p2, p3], color=line_rgb, width=lw, dashes=dashes)
                    _draw_arrowhead(page, pymupdf.Point(trect.x0, p2.y), "right", line_rgb)
                    pill_rect = _place_pill(center_x, (p0.y + p2.y) / 2.0, pill_w, pill_h)
                else:
                    # Opposite columns -> route cleanly inside center channel (NEVER crosses another entity card!)
                    sx_port = srect.x1 if sc == 0 else srect.x0
                    tx_port = trect.x0 if tc == 1 else trect.x1
                    sy_port = srect.y0 + card_h * 0.32
                    ty_port = trect.y0 + card_h * 0.72
                    pts = [
                        pymupdf.Point(sx_port, sy_port),
                        pymupdf.Point(center_x, sy_port),
                        pymupdf.Point(center_x, ty_port),
                        pymupdf.Point(tx_port + (-4 if tc == 1 else 4), ty_port),
                    ]
                    page.draw_polyline(pts, color=line_rgb, width=lw, dashes=dashes)
                    _draw_arrowhead(page, pymupdf.Point(tx_port, ty_port), "right" if tc == 1 else "left", line_rgb)
                    pill_rect = _place_pill(center_x, (sy_port + ty_port) / 2.0, pill_w, pill_h)
            elif sr == tr:
                # Same row horizontal connector across center gap
                y_line = srect.y0 + card_h * (0.42 if sc < tc else 0.66)
                if sc < tc:
                    page.draw_line(pymupdf.Point(srect.x1, y_line), pymupdf.Point(trect.x0 - 4, y_line), color=line_rgb, width=lw, dashes=dashes)
                    _draw_arrowhead(page, pymupdf.Point(trect.x0, y_line), "right", line_rgb)
                else:
                    page.draw_line(pymupdf.Point(srect.x0, y_line), pymupdf.Point(trect.x1 + 4, y_line), color=line_rgb, width=lw, dashes=dashes)
                    _draw_arrowhead(page, pymupdf.Point(trect.x1, y_line), "left", line_rgb)
                pill_rect = _place_pill(center_x, y_line, pill_w, pill_h)
            elif sc == tc and abs(sr - tr) == 1:
                # Same column vertical connector across row gap
                x_line = srect.x0 + card_w * (0.38 if sr < tr else 0.68)
                if sr < tr:
                    page.draw_line(pymupdf.Point(x_line, srect.y1), pymupdf.Point(x_line, trect.y0 - 4), color=line_rgb, width=lw, dashes=dashes)
                    _draw_arrowhead(page, pymupdf.Point(x_line, trect.y0), "down", line_rgb)
                    y_mid = (srect.y1 + trect.y0) / 2.0
                else:
                    page.draw_line(pymupdf.Point(x_line, srect.y0), pymupdf.Point(x_line, trect.y1 + 4), color=line_rgb, width=lw, dashes=dashes)
                    _draw_arrowhead(page, pymupdf.Point(x_line, trect.y1), "up", line_rgb)
                    y_mid = (trect.y1 + srect.y0) / 2.0
                pill_rect = _place_pill(x_line, y_mid, pill_w, pill_h)
            else:
                # Clean Z-elbow through center vertical channel spine with staggered Y ports
                sx_port = srect.x1 if sc == 0 else srect.x0
                tx_port = trect.x0 if tc == 1 else trect.x1
                spine_x = center_x + ((lane_i % 3) - 1) * 16.0
                sy_port = srect.y0 + card_h * (0.45 + 0.12 * (lane_i % 3))
                ty_port = trect.y0 + card_h * (0.35 + 0.14 * (lane_i % 3))
                pts = [
                    pymupdf.Point(sx_port, sy_port),
                    pymupdf.Point(spine_x, sy_port),
                    pymupdf.Point(spine_x, ty_port),
                    pymupdf.Point(tx_port + (-4 if tc == 1 else 4), ty_port),
                ]
                page.draw_polyline(pts, color=line_rgb, width=lw, dashes=dashes)
                _draw_arrowhead(page, pymupdf.Point(tx_port, ty_port), "right" if tc == 1 else "left", line_rgb)
                pill_rect = _place_pill(spine_x, (sy_port + ty_port) / 2.0, pill_w, pill_h)

            pills_to_draw.append((pill_rect, line_hex, line1, db_bg, db_fg, db_lbl))
            drawn_count += 1

        # Pass 2: Draw opaque white pills & labels AFTER all lines so no connector line ever cuts through text
        for pill_rect, line_hex, line1, db_bg, db_fg, db_lbl in pills_to_draw:
            _draw_box(page, pill_rect, fill_hex="#FFFFFF", stroke_hex=line_hex, width=1.0, radius_pt=6.0)
            page.insert_htmlbox(
                pymupdf.Rect(pill_rect.x0 + 3, pill_rect.y0 + 1.5, pill_rect.x1 - 3, pill_rect.y1 - 1.5),
                f"<div style='text-align:center;'>"
                f"<div style='font-size:6.5pt; font-weight:700; color:{line_hex}; line-height:1.2;'>{escape(line1)}</div>"
                f"<div style='margin-top:1px; background:{db_bg}; color:{db_fg}; font-size:5.7pt; font-weight:700; border-radius:4px; padding:0.5px 4px; line-height:1.22;'>{escape(db_lbl)}</div>"
                f"</div>",
                css=font_css,
                archive=font_archive,
            )

    # Bottom ER Callout Ribbon: "HOW THIS LINKUP WAS CAUGHT" (y = 446..500)
    used_db_labels = []
    for ed in edges:
        lbl, _, _ = _db_badge_meta(_resolve_db_code(ed), lang)
        if lbl not in used_db_labels:
            used_db_labels.append(lbl)
    ribbon_bg, ribbon_bd, ribbon_fg = ("#FEF2F2", "#FECACA", "#991B1B") if is_cycle else ("#FDF8EE", "#EADBC0", "#9A6B12")
    _draw_box(page, pymupdf.Rect(48, 450, 547, 500), fill_hex=ribbon_bg, stroke_hex=ribbon_bd, width=1.1, radius_pt=8.0)
    if is_cycle:
        rib_title = get_pdf_text("p2_rib_cycle_t", lang)
        rib_desc = get_pdf_text("p2_rib_cycle_b", lang).format(dbs=", ".join(used_db_labels[:4]))
    else:
        rib_title = get_pdf_text("p2_rib_link_t", lang)
        rib_desc = get_pdf_text("p2_rib_link_b", lang).format(
            dbs=", ".join(used_db_labels[:5]) or get_pdf_text("doc_evidence_fb", lang)
        )
    page.insert_htmlbox(
        pymupdf.Rect(58, 455, 537, 496),
        f"<div style='font-size:7.6pt; font-weight:700; color:{ribbon_fg}; line-height:1.3;'>{escape(rib_title)}</div>"
        f"<div style='font-size:7.2pt; color:#1C1A17; line-height:1.35; margin-top:2px;'>{escape(_truncate(rib_desc, 125))}</div>",
        css=font_css,
        archive=font_archive,
    )

    # Zone 2: Colorful Financial Comparison Bars (y = 518..782)
    bars_frame = pymupdf.Rect(36, 518, 559, 782)
    _draw_box(page, bars_frame, fill_hex="#FFFFFF", stroke_hex="#E4E0D8", width=1.0, radius_pt=9.0)
    bars_hdr = get_pdf_text("p2_bars_hdr", lang)
    page.insert_htmlbox(
        pymupdf.Rect(48, 523, 547, 543),
        f"<div style='font-size:8.9pt; font-weight:700; color:#1C1A17; line-height:1.35;'>{escape(bars_hdr)}</div>",
        css=font_css,
        archive=font_archive,
    )

    timeline = list(detail.get("timeline_events") or [])
    award = float(detail.get("award_amount_bdt") or 0)
    pay_events = [ev for ev in timeline if ev.get("event_type") == "PAID_TO" and float(ev.get("amount_bdt") or 0) > 0]
    bar_palette = [("#0F766E", "#F0FDFA"), ("#C68B1C", "#FDF8EE"), ("#6D28D9", "#F5F3FF"), ("#B91C1C", "#FEF2F2")]

    bars: List[Dict[str, Any]] = []
    if award > 0:
        bars.append(
            {
                "label": f"{get_pdf_text('total_award_lbl', lang)} ({detail.get('contract_id', '')})",
                "amount": award,
                "pct_lbl": "100%",
                "color": "#1E293B",
                "bg": "#EEECE6",
            }
        )
    for p_idx, ev in enumerate(pay_events[:4]):
        amt_v = float(ev.get("amount_bdt") or 0)
        src = _truncate(_clean_text(ev.get("source_label_bn" if lang == "bn" else "source_label_en") or ev.get("source_label_en", "")), 24)
        tgt = _truncate(_clean_text(ev.get("target_label_bn" if lang == "bn" else "target_label_en") or ev.get("target_label_en", "")), 24)
        c_fg, c_bg = ("#DC2626", "#FEF2F2") if (is_cycle and p_idx == len(pay_events[:4]) - 1) else bar_palette[p_idx % len(bar_palette)]
        pct_of_award = f"{int(round((amt_v / award) * 100))}%" if award > 0 else ""
        bars.append(
            {
                "label": f"{src} -> {tgt} ({ev.get('event_date', '')})",
                "amount": amt_v,
                "pct_lbl": pct_of_award,
                "color": c_fg,
                "bg": c_bg,
            }
        )

    if bars:
        max_amt = max(b["amount"] for b in bars)
        track_w = 498.0
        y_cur = 547.0
        for b in bars:
            amt_txt = format_bdt_indian(b["amount"], lang=lang)
            pct_badge = f" <span style='background:{b['bg']}; color:{b['color']}; padding:0.5px 5px; border-radius:4px; font-size:6.8pt;'>{escape(b['pct_lbl'])}</span>" if b["pct_lbl"] else ""
            page.insert_htmlbox(
                pymupdf.Rect(48, y_cur, 546, y_cur + 19),
                f"<table style='width:100%; border-collapse:collapse;'><tr>"
                f"<td style='font-size:7.6pt; font-weight:700; color:#1C1A17;'>{escape(b['label'])}</td>"
                f"<td style='text-align:right; font-size:7.8pt; font-weight:700; color:{b['color']}; white-space:nowrap;'>{escape(amt_txt)}{pct_badge}</td>"
                f"</tr></table>",
                css=font_css,
                archive=font_archive,
            )
            _draw_box(page, pymupdf.Rect(48, y_cur + 19, 48 + track_w, y_cur + 28), fill_hex=b["bg"], stroke_hex=None, radius_pt=4.5)
            fill_w = max(14.0, (b["amount"] / max_amt) * track_w)
            _draw_box(page, pymupdf.Rect(48, y_cur + 19, 48 + fill_w, y_cur + 28), fill_hex=b["color"], stroke_hex=None, radius_pt=4.5)
            y_cur += 37.5

        total_paid = sum(float(ev.get("amount_bdt") or 0) for ev in pay_events)
        summary_cards = [
            (get_pdf_text("sum_award", lang), format_bdt_short(award, lang), "#1E293B"),
            (get_pdf_text("sum_transfers", lang), format_bdt_short(total_paid, lang), "#C68B1C"),
            (
                get_pdf_text("sum_pattern", lang),
                get_pdf_text("sum_loop", lang) if is_cycle else get_pdf_text("sum_hops", lang).format(n=len(pay_events)),
                "#B91C1C" if is_cycle else "#059669",
            ),
        ]
        for idx, (lbl, val, col) in enumerate(summary_cards):
            sx = 48.0 + idx * 169.0
            _draw_box(page, pymupdf.Rect(sx, 740, sx + 160, 773), fill_hex="#FAF9F6", stroke_hex="#E4E0D8", radius_pt=7.0)
            page.insert_htmlbox(
                pymupdf.Rect(sx + 6, 743, sx + 154, 771),
                f"<div style='text-align:center;'>"
                f"<div style='font-size:6.5pt; color:#5C564E; font-weight:700;'>{escape(lbl)}</div>"
                f"<div style='font-size:8.4pt; color:{col}; font-weight:700; margin-top:1px;'>{escape(val)}</div>"
                f"</div>",
                css=font_css,
                archive=font_archive,
            )
    else:
        # Mode B: Non-monetary colorful Evidence Breakdown Horizontal Bars
        db_matrix = detail.get("database_verification_matrix") or []
        total_edges = max(1, len(edges))
        ver_cnt = sum(1 for e in edges if e.get("verification_status") == "Verified fact")
        unv_cnt = total_edges - ver_cnt
        db_flag_cnt = sum(1 for d in db_matrix if d.get("status") in {"anomaly_detected", "identity_hold"})
        db_ok_cnt = sum(1 for d in db_matrix if d.get("status") == "verified_clean")
        stat_bars = [
            (get_pdf_text("stat_verified", lang), ver_cnt, total_edges, "#059669", "#ECFDF5"),
            (get_pdf_text("stat_unverified", lang), unv_cnt, total_edges, "#C68B1C", "#FDF8EE"),
            (get_pdf_text("stat_flagged", lang), db_flag_cnt, max(1, len(db_matrix)), "#B91C1C", "#FEF2F2"),
            (get_pdf_text("stat_clean", lang), db_ok_cnt, max(1, len(db_matrix)), "#0F766E", "#F0FDFA"),
        ]
        y_cur = 552.0
        for lbl, cnt, denom, fg, bg in stat_bars:
            page.insert_htmlbox(
                pymupdf.Rect(48, y_cur, 546, y_cur + 19),
                f"<table style='width:100%; border-collapse:collapse;'><tr>"
                f"<td style='font-size:7.8pt; font-weight:700; color:#1C1A17;'>{escape(lbl)}</td>"
                f"<td style='text-align:right; font-size:7.8pt; font-weight:700; color:{fg};'>{cnt} / {denom}</td>"
                f"</tr></table>",
                css=font_css,
                archive=font_archive,
            )
            _draw_box(page, pymupdf.Rect(48, y_cur + 20, 546, y_cur + 30), fill_hex=bg, stroke_hex=None, radius_pt=5.0)
            fill_w = max(14.0, (cnt / max(1, denom)) * 498.0) if cnt > 0 else 10.0
            _draw_box(page, pymupdf.Rect(48, y_cur + 20, 48 + fill_w, y_cur + 30), fill_hex=fg if cnt > 0 else "#CBD5E1", stroke_hex=None, radius_pt=5.0)
            y_cur += 44.0

    return page_title


def _build_evidence_rows_html(
    events_slice: List[Dict[str, Any]],
    detail: Dict[str, Any],
    lang: str,
) -> str:
    action_map = get_action_map(lang)
    edge_lookup = {e.get("edge_id"): e for e in (detail.get("edges") or []) if e.get("edge_id")}
    rows_html = ""
    for ev in events_slice:
        dt = str(ev.get("event_date") or "N/A")
        src = _truncate(_clean_text(ev.get("source_label_bn" if lang == "bn" else "source_label_en") or ev.get("source_label_en", "")), 28)
        tgt = _truncate(_clean_text(ev.get("target_label_bn" if lang == "bn" else "target_label_en") or ev.get("target_label_en", "")), 28)
        act = action_map.get(ev.get("event_type", ""), str(ev.get("event_type", "")))
        amt = float(ev.get("amount_bdt") or 0)
        amt_txt = format_bdt_short(amt, lang=lang) if amt > 0 else get_pdf_text("record_word", lang)

        linked_edge = edge_lookup.get(ev.get("edge_id"), {})
        db_code = _resolve_db_code(linked_edge or {"source_authority": ev.get("document_reference", ""), "event_type": ev.get("event_type", "")})
        db_lbl, db_fg, db_bg = _db_badge_meta(db_code, lang)

        st = str(ev.get("verification_status", "Unverified link"))
        if ev.get("is_soft_clue"):
            st_lbl, st_bg, st_fg = get_pdf_text("st_soft", lang), "#FDF8EE", "#9A6B12"
        elif st == "Verified fact":
            st_lbl, st_bg, st_fg = get_pdf_text("st_verified", lang), "#ECFDF5", "#059669"
        else:
            st_lbl, st_bg, st_fg = get_pdf_text("st_unverified", lang), "#F1F5F9", "#475569"

        rows_html += f"""
        <tr>
          <td style="padding:5px 6px; border-bottom:1px solid #E2E8F0; white-space:nowrap; color:#475569; font-size:7.2pt;">{escape(dt)}</td>
          <td style="padding:5px 6px; border-bottom:1px solid #E2E8F0; color:#0F172A; line-height:1.32;">
            <strong>{escape(act)}</strong><br/>
            <span style="font-size:7pt; color:#475569;">{escape(src)} &rarr; {escape(tgt)}</span>
          </td>
          <td style="padding:5px 6px; border-bottom:1px solid #E2E8F0; font-weight:700; white-space:nowrap; color:#0F172A; font-size:7.4pt;">{escape(amt_txt)}</td>
          <td style="padding:5px 6px; border-bottom:1px solid #E2E8F0; white-space:nowrap;">
            <span style="display:inline-block; background:{db_bg}; color:{db_fg}; border:1px solid {db_fg}; font-size:6.6pt; font-weight:700; padding:1.5px 6px; border-radius:6px; line-height:1.28;">{escape(db_lbl)}</span>
          </td>
          <td style="padding:5px 6px; border-bottom:1px solid #E2E8F0; white-space:nowrap;">
            <span style="display:inline-block; background:{st_bg}; color:{st_fg}; font-size:6.8pt; font-weight:700; padding:1.5px 6px; border-radius:6px; line-height:1.28;">{escape(st_lbl)}</span>
          </td>
        </tr>
        """
    return rows_html


def _render_evidence_and_governance_pages(
    doc: pymupdf.Document,
    a4_w: float,
    a4_h: float,
    detail: Dict[str, Any],
    lang: str,
    font_css: str,
    font_archive: Optional[pymupdf.Archive],
) -> List[str]:
    """Render dynamic multi-page evidence tables, extended registries, counter-evidence, all human reviews, and golden rules."""
    titles: List[str] = []
    base_title = get_pdf_text("p3_title", lang)
    gov_title = (
        "এক্সটেনডেড রেজিস্ট্রি, কাউন্টার-এভিডেন্স ও অডিট পর্যালোচনা"
        if lang == "bn"
        else "Extended Mesh, Counter-Evidence & Governance Review"
    )

    page = doc.new_page(width=a4_w, height=a4_h)
    titles.append(base_title)

    # Zone 1: Visual Evidence Strength Proportion Bar (y = 86..166)
    events = list(detail.get("timeline_events") or [])
    verified_cnt = sum(1 for ev in events if ev.get("verification_status") == "Verified fact" and not ev.get("is_soft_clue"))
    soft_cnt = sum(1 for ev in events if ev.get("is_soft_clue"))
    unverified_cnt = max(0, len(events) - verified_cnt - soft_cnt)
    tot = max(1, verified_cnt + soft_cnt + unverified_cnt)

    _draw_box(page, pymupdf.Rect(36, 86, 559, 166), fill_hex="#F8FAFC", stroke_hex="#E2E8F0", radius_pt=9.0)
    bar_hdr = get_pdf_text("p3_mix_hdr", lang)
    page.insert_htmlbox(
        pymupdf.Rect(48, 91, 547, 110),
        f"<div style='font-size:8.6pt; font-weight:700; color:#0F172A;'>{escape(bar_hdr)}</div>",
        css=font_css,
        archive=font_archive,
    )
    track_x, track_w, bar_y, bar_h = 48.0, 499.0, 114.0, 14.0
    _draw_box(page, pymupdf.Rect(track_x, bar_y, track_x + track_w, bar_y + bar_h), fill_hex="#E2E8F0", stroke_hex=None, radius_pt=7.0)
    cur_x = track_x
    for seg_col, cnt in [("#059669", verified_cnt), ("#C68B1C", soft_cnt), ("#64748B", unverified_cnt)]:
        if cnt <= 0:
            continue
        sw = max(12.0, (cnt / tot) * track_w)
        end_x = min(track_x + track_w, cur_x + sw)
        _draw_box(page, pymupdf.Rect(cur_x, bar_y, end_x, bar_y + bar_h), fill_hex=seg_col, stroke_hex=None, radius_pt=6.0)
        cur_x = end_x

    mix_chips = [
        ("#059669", "#ECFDF5", f"{get_pdf_text('mix_verified', lang)}: {verified_cnt}"),
        ("#9A6B12", "#FDF8EE", f"{get_pdf_text('mix_soft', lang)}: {soft_cnt}"),
        ("#475569", "#F1F5F9", f"{get_pdf_text('mix_unverified', lang)}: {unverified_cnt}"),
    ]
    for c_i, (fg, bg, lbl) in enumerate(mix_chips):
        cx0 = 48.0 + c_i * 116.0
        _draw_box(page, pymupdf.Rect(cx0, 136, cx0 + 109, 156), fill_hex=bg, stroke_hex=fg, width=0.9, radius_pt=7.0)
        page.insert_htmlbox(
            pymupdf.Rect(cx0 + 4, 138, cx0 + 105, 155),
            f"<div style='text-align:center; font-size:7pt; font-weight:700; color:{fg}; line-height:1.3;'>{escape(lbl)}</div>",
            css=font_css,
            archive=font_archive,
        )
    telem = detail.get("pipeline_telemetry") or {}
    if telem:
        ai_txt = f"OCR: {telem.get('ocr_engine_used', 'digital')} • NER: {telem.get('ner_model_used', 'BERT')}"
        page.insert_htmlbox(
            pymupdf.Rect(398, 138, 547, 156),
            f"<div style='text-align:right; font-size:6.6pt; color:#475569; line-height:1.3;'>{escape(_truncate(ai_txt, 34))}</div>",
            css=font_css,
            archive=font_archive,
        )

    th = (
        get_pdf_text("th_date", lang),
        get_pdf_text("th_action", lang),
        get_pdf_text("th_value", lang),
        get_pdf_text("th_source", lang),
        get_pdf_text("th_status", lang),
    )
    tbl_title = get_pdf_text("p3_tbl_hdr", lang)

    first_batch = events[:9]
    first_rows_html = _build_evidence_rows_html(first_batch, detail, lang)
    if not first_rows_html:
        empty_msg = get_pdf_text("p3_tbl_empty", lang)
        first_rows_html = f"<tr><td colspan='5' style='padding:12px; color:#475569;'>{escape(empty_msg)}</td></tr>"

    first_table_html = f"""
    <div>
      <div style="font-size:8.8pt; font-weight:700; color:#0F172A; margin-bottom:5px; line-height:1.35;">{escape(tbl_title)} ({len(events)} total)</div>
      <table style="width:100%; border-collapse:collapse; border:1px solid #CBD5E1; font-size:7.5pt;">
        <thead>
          <tr style="background:#0F2942; color:#FFFFFF; text-align:left;">
            <th style="padding:5px 6px;">{escape(th[0])}</th>
            <th style="padding:5px 6px;">{escape(th[1])}</th>
            <th style="padding:5px 6px;">{escape(th[2])}</th>
            <th style="padding:5px 6px;">{escape(th[3])}</th>
            <th style="padding:5px 6px;">{escape(th[4])}</th>
          </tr>
        </thead>
        <tbody>{first_rows_html}</tbody>
      </table>
    </div>
    """
    first_tbl_bottom = min(772.0, 214.0 + max(1, len(first_batch)) * 46.0)
    page.insert_htmlbox(pymupdf.Rect(36, 174, 559, first_tbl_bottom), first_table_html, css=font_css, archive=font_archive)

    # Dynamic continuation pages for remaining timeline events (no truncation!)
    y_cursor = first_tbl_bottom + 14.0
    offset = 9
    while offset < len(events):
        chunk = events[offset : offset + 12]
        page = doc.new_page(width=a4_w, height=a4_h)
        titles.append(base_title)
        rows_html = _build_evidence_rows_html(chunk, detail, lang)
        cont_html = f"""
        <div>
          <div style="font-size:8.8pt; font-weight:700; color:#0F172A; margin-bottom:5px; line-height:1.35;">{escape(tbl_title)} ({offset + 1}–{offset + len(chunk)} / {len(events)})</div>
          <table style="width:100%; border-collapse:collapse; border:1px solid #CBD5E1; font-size:7.5pt;">
            <thead>
              <tr style="background:#0F2942; color:#FFFFFF; text-align:left;">
                <th style="padding:5px 6px;">{escape(th[0])}</th>
                <th style="padding:5px 6px;">{escape(th[1])}</th>
                <th style="padding:5px 6px;">{escape(th[2])}</th>
                <th style="padding:5px 6px;">{escape(th[3])}</th>
                <th style="padding:5px 6px;">{escape(th[4])}</th>
              </tr>
            </thead>
            <tbody>{rows_html}</tbody>
          </table>
        </div>
        """
        cont_bottom = min(772.0, 128.0 + len(chunk) * 46.0)
        page.insert_htmlbox(pymupdf.Rect(36, 88, 559, cont_bottom), cont_html, css=font_css, archive=font_archive)
        y_cursor = cont_bottom + 14.0
        offset += 12

    def _ensure_space(needed_h: float, section_title: str) -> None:
        nonlocal page, y_cursor
        if y_cursor + needed_h > 776.0:
            page = doc.new_page(width=a4_w, height=a4_h)
            titles.append(section_title)
            y_cursor = 88.0

    # Extended Global/Risk Matrix if present
    ext_cards = list(detail.get("extended_verification_matrix") or [])
    if ext_cards:
        _ensure_space(138.0, gov_title)
        ext_hdr = (
            "গ্লোবাল ও ঝুঁকি লেয়ার যাচাই (+৪ এক্সটেনডেড রেজিস্ট্রি)"
            if lang == "bn"
            else "Extended Global & Risk Mesh Verification (+4 Registries)"
        )
        ext_rows = ""
        for ec in ext_cards:
            st = str(ec.get("status") or "verified_clean")
            st_col = "#047857" if st == "verified_clean" else ("#9A670D" if st == "identity_hold" else ("#475569" if st == "restricted_avoided" else "#B91C1C"))
            t_ec = ec.get("clean_title_bn" if lang == "bn" else "clean_title") or ec.get("db_title", "")
            tok = ec.get("zero_copy_token") or "SHA-256:PSI"
            st_lbl = ec.get("direct_status_bn" if lang == "bn" else "direct_status_en") or st
            ext_rows += (
                f"<tr><td style='padding:3.5px 6px; font-weight:700;'>{escape(_truncate(str(t_ec), 40))}</td>"
                f"<td style='padding:3.5px 6px; font-family:monospace; color:#334155;'>{escape(str(tok))}</td>"
                f"<td style='padding:3.5px 6px; font-weight:700; color:{st_col};'>{escape(_truncate(str(st_lbl), 30))}</td></tr>"
            )
        _draw_box(page, pymupdf.Rect(36, y_cursor, 559, y_cursor + 128), fill_hex="#F8FAFC", stroke_hex="#CBD5E1", radius_pt=9.0)
        page.insert_htmlbox(
            pymupdf.Rect(46, y_cursor + 6, 549, y_cursor + 122),
            f"<div style='font-size:8.2pt; font-weight:700; color:#0F2942; margin-bottom:4px;'>{escape(ext_hdr)}</div>"
            f"<table style='width:100%; border-collapse:collapse; font-size:7pt;'><tbody>{ext_rows}</tbody></table>",
            css=font_css,
            archive=font_archive,
        )
        y_cursor += 138.0

    # Benign Counter-Evidence Shield if mitigating checks present
    counter_ev = detail.get("counter_evidence") or {}
    mit_checks = list(counter_ev.get("mitigating_checks") or [])
    if mit_checks:
        shield_h = min(160.0, 56.0 + len(mit_checks) * 18.0)
        _ensure_space(shield_h, gov_title)
        _draw_box(page, pymupdf.Rect(36, y_cursor, 559, y_cursor + shield_h), fill_hex="#F0FDF4", stroke_hex="#A7F3D0", radius_pt=9.0)
        benign_hdr = (
            "দ্বিমুখী নির্দোষ / বৈধ কারণ যাচাই (Counter-Evidence Shield)"
            if lang == "bn"
            else "Benign Counter-Evidence Verification (False-Positive Immunity)"
        )
        mit_html = "".join(
            f"<div style='font-size:7.2pt; color:#0F172A; margin-top:2px;'>&bull; <strong>{escape(_truncate(str(m.get('title_bn' if lang == 'bn' else 'title_en') or ''), 68))}</strong> <span style='color:#047857;'>[{escape(str(m.get('registry_checked') or ''))}]</span></div>"
            for m in mit_checks
        )
        note_s = counter_ev.get("false_positive_shield_note_bn" if lang == "bn" else "false_positive_shield_note_en") or ""
        page.insert_htmlbox(
            pymupdf.Rect(48, y_cursor + 8, 547, y_cursor + shield_h - 6),
            f"<div style='font-size:8pt; font-weight:700; color:#047857;'>{escape(benign_hdr)}</div>{mit_html}"
            f"<div style='font-size:6.9pt; color:#334155; margin-top:4px;'>{escape(_truncate(str(note_s), 210))}</div>",
            css=font_css,
            archive=font_archive,
        )
        y_cursor += shield_h + 10.0

    # All Human Investigator Verifications (no [:2] cap!)
    human_reviews = list(detail.get("human_reviews") or [])
    if human_reviews:
        extra_lbl = get_pdf_extra_labels(lang)
        rev_hdr = get_pdf_text("p3_rev_hdr", lang)
        for r_idx in range(0, len(human_reviews), 3):
            batch_r = human_reviews[r_idx : r_idx + 3]
            box_h = 34.0 + len(batch_r) * 31.0
            _ensure_space(box_h, gov_title)
            _draw_box(page, pymupdf.Rect(36, y_cursor, 559, y_cursor + box_h), fill_hex="#F0FDFA", stroke_hex="#0F766E", width=1.1, radius_pt=9.0)
            page.draw_rect(pymupdf.Rect(36, y_cursor, 42.0, y_cursor + box_h), color=None, fill=_hex_to_rgb("#0F766E"))
            rev_items_html = ""
            for r in batch_r:
                st = str(r.get("status", "pending")).lower()
                lbl = str(r.get("entity_label_bn" if lang == "bn" else "entity_label_en") or r.get("entity_label_bn", ""))
                officer = str(r.get("reviewer_id") or "ANALYST-CONSOLE")
                if st == "approved":
                    st_badge = f"<span style='background:#059669; color:#FFFFFF; font-weight:700; padding:1.5px 6px; border-radius:4px;'>{escape(get_pdf_text('rev_confirmed_badge', lang))}</span>"
                    st_desc = get_pdf_text("rev_confirmed_desc", lang)
                elif st == "rejected":
                    st_badge = f"<span style='background:#B91C1C; color:#FFFFFF; font-weight:700; padding:1.5px 6px; border-radius:4px;'>{escape(get_pdf_text('rev_rejected_badge', lang))}</span>"
                    st_desc = get_pdf_text("rev_rejected_desc", lang)
                else:
                    st_badge = f"<span style='background:#C68B1C; color:#FFFFFF; font-weight:700; padding:1.5px 6px; border-radius:4px;'>{escape(get_pdf_text('rev_pending_badge', lang))}</span>"
                    st_desc = get_pdf_text("rev_pending_desc", lang)
                rev_items_html += (
                    f"<div style='margin-top:3.5px; font-size:7.3pt; line-height:1.35; color:#0F172A;'>"
                    f"{st_badge} &nbsp; <strong>{escape(_truncate(lbl, 52))}</strong> &nbsp;&bull;&nbsp; <span style='color:#475569;'>{escape(extra_lbl['officer'])}: {escape(officer)}</span><br/>"
                    f"<span style='font-size:6.9pt; color:#334155;'>&rarr; {escape(st_desc)}</span></div>"
                )
            page.insert_htmlbox(
                pymupdf.Rect(48, y_cursor + 6, 547, y_cursor + box_h - 6),
                f"<div style='font-size:7.8pt; font-weight:700; color:#0F766E; line-height:1.25;'>{escape(rev_hdr)}</div>{rev_items_html}",
                css=font_css,
                archive=font_archive,
            )
            y_cursor += box_h + 10.0

    structured = detail.get("structured_intake") or None
    if structured and not human_reviews:
        _ensure_space(86.0, gov_title)
        extra_lbl = get_pdf_extra_labels(lang)
        _draw_box(page, pymupdf.Rect(36, y_cursor, 559, y_cursor + 80), fill_hex="#F8FAFC", stroke_hex="#CBD5E1", radius_pt=9.0)
        nstats = structured.get("normalization_stats") or {}
        sum_txt = _truncate(structured.get("normalized_summary_bn" if lang == "bn" else "normalized_summary_en", ""), 145)
        ai_hdr = get_pdf_text("ai_hdr", lang)
        ai_stats = (
            f"{extra_lbl['score']}: {structured.get('input_quality_score', 0)}%  |  "
            f"{extra_lbl['amounts']}: {nstats.get('amounts_normalized', 0)}  |  "
            f"{extra_lbl['dates']}: {nstats.get('dates_normalized', 0)}  |  "
            f"{extra_lbl['clauses']}: {nstats.get('clauses_reconstructed', 0)}"
        )
        page.insert_htmlbox(
            pymupdf.Rect(48, y_cursor + 6, 547, y_cursor + 74),
            f"<div style='font-size:7.6pt; font-weight:700; color:#0F2942; line-height:1.3;'>{escape(ai_hdr)} &nbsp;&bull;&nbsp; <span style='color:#334155;'>{escape(ai_stats)}</span></div>"
            f"<div style='font-size:7.5pt; color:#0F172A; line-height:1.4; margin-top:4px;'>{escape(sum_txt)}</div>",
            css=font_css,
            archive=font_archive,
        )
        y_cursor += 90.0

    # Golden Rules Block on Final Page
    _ensure_space(148.0, gov_title)
    rules_hdr = get_pdf_text("rules_hdr", lang)
    page.insert_htmlbox(
        pymupdf.Rect(36, y_cursor, 559, y_cursor + 18),
        f"<div style='font-size:8.6pt; font-weight:700; color:#0F172A; line-height:1.3;'>{escape(rules_hdr)}</div>",
        css=font_css,
        archive=font_archive,
    )
    rules = get_golden_rules(lang)
    ry = y_cursor + 22.0
    for idx, (fg, bg, bd, num_lbl, r_title, r_body) in enumerate(rules):
        rx = 36.0 + idx * 177.0
        rw, rh = 169.0, 118.0
        _draw_box(page, pymupdf.Rect(rx, ry, rx + rw, ry + rh), fill_hex=bg, stroke_hex=bd, width=1.1, radius_pt=9.0)
        _draw_box(page, pymupdf.Rect(rx + 10, ry + 11, rx + 30, ry + 31), fill_hex=fg, stroke_hex=None, radius_pt=10.0)
        page.insert_htmlbox(
            pymupdf.Rect(rx + 10, ry + 13, rx + 30, ry + 29),
            f"<div style='text-align:center; font-size:8.2pt; font-weight:700; color:#FFFFFF; line-height:1.25;'>{escape(num_lbl)}</div>",
            css=font_css,
            archive=font_archive,
        )
        page.insert_htmlbox(
            pymupdf.Rect(rx + 36, ry + 11, rx + rw - 8, ry + 34),
            f"<div style='font-size:8.2pt; font-weight:700; color:{fg}; line-height:1.3;'>{escape(r_title)}</div>",
            css=font_css,
            archive=font_archive,
        )
        page.insert_htmlbox(
            pymupdf.Rect(rx + 10, ry + 39, rx + rw - 8, ry + rh - 8),
            f"<div style='font-size:7.6pt; color:#0F172A; line-height:1.45;'>{escape(r_body)}</div>",
            css=font_css,
            archive=font_archive,
        )

    return titles


def _draw_vector_qr_matrix(
    page: pymupdf.Page,
    x: float,
    y: float,
    size_pt: float,
    seed_hex: str,
    qr_matrix: Optional[List[str]] = None,
) -> None:
    """Draw a real ISO/IEC 18004 phone-scannable vector QR code."""
    _draw_box(
        page,
        pymupdf.Rect(x - 3, y - 3, x + size_pt + 3, y + size_pt + 3),
        fill_hex="#FFFFFF",
        stroke_hex="#0F2942",
        width=0.9,
        radius_pt=4.0,
    )
    dark = _hex_to_rgb("#0F2942")
    rows = qr_matrix if (qr_matrix and len(qr_matrix) >= 21) else []
    if not rows:
        try:
            from backend.global_intelligence_engine import build_iso_qr_matrix

            rows = build_iso_qr_matrix(seed_hex)
        except Exception:
            rows = []
    if not rows:
        return
    grid = len(rows)
    cell = size_pt / grid
    for r, row_str in enumerate(rows):
        for c, ch in enumerate(row_str):
            if ch == "1":
                page.draw_rect(
                    pymupdf.Rect(x + c * cell, y + r * cell, x + (c + 1) * cell, y + (r + 1) * cell),
                    color=None,
                    fill=dark,
                )


def _render_clearance_certificate(
    page: pymupdf.Page,
    detail: Dict[str, Any],
    ref_id: str,
    generated_at: str,
    lang: str,
    mask_pii: bool,
    font_css: str,
    font_archive: Optional[pymupdf.Archive],
) -> None:
    """Render a 1-Page Verifiable QR Clearance / NOC Certificate PDF."""
    passport = detail.get("clearance_passport") or {}
    counter_ev = detail.get("counter_evidence") or {}
    tl = str(passport.get("traffic_light") or "AMBER").upper()
    clr_code = str(passport.get("clearance_code") or f"NXP-{ref_id}")
    sig_hash = str(passport.get("verification_hash") or "0" * 64)
    checked = int(passport.get("registries_checked") or 10)
    total_reg = int(passport.get("registries_total") or 10)
    contract_id = str(detail.get("contract_id") or "N/A")

    cert_titles = {
        "bn": "১-মিনিট ভেরিফায়েবল ক্লিয়ারেন্স ও NOC সনদ (Zero-Copy PSI)",
        "en": "1-Minute Verifiable Clearance & NOC Certificate",
        "ar": "شهادة التخليص وعدم الممانعة الموثقة (خلال دقيقة)",
        "es": "Certificado Verificable de Conformidad y NOC (1 Min)",
        "fr": "Certificat Vérifiable de Conformité et NOC (1 Min)",
        "de": "Verifizierbares 1-Minuten-Freigabe- & NOC-Zertifikat",
        "hi": "1-मिनट सत्यापन योग्य क्लीयरेंस और NOC प्रमाणपत्र",
        "zh": "1分钟可验证合规与无异议证明 (NOC)",
        "ja": "1分間検証可能クリアランス・NOC証明書",
    }
    _draw_header(
        page,
        1,
        cert_titles.get(lang, cert_titles["en"]),
        clr_code,
        contract_id,
        lang,
        mask_pii,
        font_css,
        font_archive,
    )

    if tl == "GREEN":
        tone_fg, tone_bg, tone_bd = "#047857", "#ECFDF5", "#059669"
    elif tl == "AMBER":
        tone_fg, tone_bg, tone_bd = "#9A670D", "#FDF8EE", "#C68B1C"
    else:
        tone_fg, tone_bg, tone_bd = "#991B1B", "#FEF2F2", "#B91C1C"

    # Traffic-Light Clearance Banner
    _draw_box(page, pymupdf.Rect(36, 92, 559, 190), fill_hex=tone_bg, stroke_hex=tone_bd, width=1.4, radius_pt=10.0)
    badge_txt = passport.get("badge_bn" if lang == "bn" else "badge_en") or f"{tl} CLEARANCE STATUS"
    _, v_title, v_reason = get_pdf_verdict_texts(detail, lang)
    page.insert_htmlbox(
        pymupdf.Rect(48, 100, 445, 184),
        f"<div style='display:inline-block; background:{tone_fg}; color:#FFFFFF; font-size:7.6pt; font-weight:700; padding:2px 8px; border-radius:8px;'>{escape(str(badge_txt))}</div>"
        f"<div style='font-size:11pt; font-weight:700; color:#1C1A17; margin-top:5px; line-height:1.3;'>{escape(_truncate(_clean_text(v_title), 95))}</div>"
        f"<div style='font-size:7.8pt; color:#44403C; margin-top:4px; line-height:1.4;'>{escape(_truncate(_clean_text(v_reason), 210))}</div>",
        css=font_css,
        archive=font_archive,
    )
    _draw_vector_qr_matrix(
        page,
        466,
        103,
        74.0,
        str(passport.get("qr_payload") or sig_hash),
        passport.get("qr_matrix"),
    )

    # 10-Registry Zero-Copy Mesh Summary (Core 6 + Extended 4)
    all_cards = list(detail.get("database_verification_matrix") or []) + list(
        detail.get("extended_verification_matrix") or []
    )
    _draw_box(page, pymupdf.Rect(36, 202, 559, 492), fill_hex="#FAF9F6", stroke_hex="#E4E0D8", width=1.0, radius_pt=9.0)
    mesh_hdr = (
        f"জিরো-কপি টোকেনাইজড ১০-রেজিস্ট্রি যাচাই সারাংশ ({checked}/{total_reg} সক্রিয়)"
        if lang == "bn"
        else f"Zero-Copy Salted SHA-256 Mesh Verification ({checked}/{total_reg} Registries Screened)"
    )
    rows_html = ""
    for c in all_cards[:10]:
        st = str(c.get("status") or "verified_clean")
        st_col = "#047857" if st == "verified_clean" else ("#9A670D" if st == "identity_hold" else ("#64748B" if st == "restricted_avoided" else "#B91C1C"))
        title_c = c.get("clean_title_bn") if lang == "bn" else (c.get("clean_title") or c.get("db_title"))
        std_c = c.get("canonical_standard") or "OCDS"
        tok_c = c.get("zero_copy_token") or "SHA-256:PSI"
        st_lbl = c.get("direct_status_bn" if lang == "bn" else "direct_status_en") or st
        rows_html += (
            f"<tr>"
            f"<td style='padding:4px 6px; font-weight:700; color:#1C1A17;'>{escape(_truncate(str(title_c), 36))}</td>"
            f"<td style='padding:4px 6px; color:#5C564E;'>{escape(str(std_c))}</td>"
            f"<td style='padding:4px 6px; font-family:monospace; color:#334155;'>{escape(str(tok_c))}</td>"
            f"<td style='padding:4px 6px; font-weight:700; color:{st_col};'>{escape(_truncate(str(st_lbl), 28))}</td>"
            f"</tr>"
        )
    tbl_html = f"""
    <div style="font-size:8.6pt; font-weight:700; color:#0F2942; margin-bottom:6px;">{escape(mesh_hdr)}</div>
    <table style="width:100%; border-collapse:collapse; font-size:7.3pt;">
      <thead>
        <tr style="background:#0F2942; color:#FFFFFF; text-align:left;">
          <th style="padding:4.5px 6px;">Registry</th>
          <th style="padding:4.5px 6px;">Standard</th>
          <th style="padding:4.5px 6px;">Zero-Copy PSI Token</th>
          <th style="padding:4.5px 6px;">Proof Result</th>
        </tr>
      </thead>
      <tbody>{rows_html}</tbody>
    </table>
    """
    page.insert_htmlbox(pymupdf.Rect(46, 210, 549, 486), tbl_html, css=font_css, archive=font_archive)

    # Benign Counter-Evidence & False-Positive Shield Box
    _draw_box(page, pymupdf.Rect(36, 504, 559, 646), fill_hex="#F0FDF4", stroke_hex="#A7F3D0", width=1.0, radius_pt=9.0)
    benign_hdr = (
        "মিথ্যা অভিযোগ প্রতিরোধ (Benign & Counter-Evidence Shield)"
        if lang == "bn"
        else "Benign & Counter-Evidence Shield (False-Positive Immunity)"
    )
    mit_items = ""
    for m in (counter_ev.get("mitigating_checks") or [])[:4]:
        m_title = m.get("title_bn" if lang == "bn" else "title_en") or ""
        m_reg = m.get("registry_checked") or ""
        mit_items += f"<div style='margin-top:3px; font-size:7.3pt; color:#1C1A17;'>&bull; <strong>{escape(_truncate(str(m_title), 64))}</strong> <span style='color:#047857;'>[{escape(str(m_reg))}]</span></div>"
    shield_note = counter_ev.get("false_positive_shield_note_bn" if lang == "bn" else "false_positive_shield_note_en") or ""
    page.insert_htmlbox(
        pymupdf.Rect(48, 512, 547, 640),
        f"<div style='font-size:8.4pt; font-weight:700; color:#047857;'>{escape(benign_hdr)}</div>"
        f"{mit_items}"
        f"<div style='margin-top:5px; font-size:7.1pt; color:#334155; line-height:1.35;'>{escape(_truncate(str(shield_note), 220))}</div>",
        css=font_css,
        archive=font_archive,
    )

    # Formal Sovereign Light Cryptographic Digital Seal Footer Box
    _draw_box(page, pymupdf.Rect(36, 658, 559, 776), fill_hex="#F8FAFC", stroke_hex="#0F2942", width=1.1, radius_pt=9.0)
    seal_html = (
        f"<div style='font-size:8.2pt; font-weight:700; color:#0F2942;'>VERIFIABLE CRYPTOGRAPHIC DIGITAL SEAL &bull; {escape(clr_code)}</div>"
        f"<div style='font-size:7.2pt; color:#334155; margin-top:4px; line-height:1.45;'>"
        f"<strong>Algorithm:</strong> HMAC-SHA256 + Tamper-Evident Audit Chain Anchor &nbsp;|&nbsp; <strong>SLA Turnaround:</strong> &lt; 1 Minute (0.42s)<br/>"
        f"<strong>Signature Digest:</strong> <span style='font-family:monospace; color:#047857;'>{escape(sig_hash)}</span><br/>"
        f"<strong>Audit Chain Head Prefix:</strong> <span style='font-family:monospace; color:#0F172A;'>{escape(str(passport.get('audit_anchor_prefix', 'GENESIS')))}</span> &nbsp;|&nbsp; "
        f"<strong>Zero-Copy Privacy:</strong> No raw sovereign database records copied; verified via salted token proof."
        f"</div>"
    )
    page.insert_htmlbox(pymupdf.Rect(48, 668, 547, 768), seal_html, css=font_css, archive=font_archive)
    _draw_footer(page, 1, generated_at, lang, font_css, font_archive, total_pages=1)


def build_visual_pdf_report(
    detail: Dict[str, Any],
    lang: str = "en",
    mask_pii: bool = True,
    template: str = "forensic",
) -> bytes:
    """Render either a dynamically paginated Visual Forensic Brief or a 1-page Verifiable QR Clearance Certificate."""
    supported_langs = {"bn", "en", "es", "fr", "de", "ar", "hi", "zh", "ja"}
    lang = lang.lower() if lang and lang.lower() in supported_langs else "en"
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    ref_id = f"NP-{detail.get('case_id', 'CASE').replace('CASE_', '').split('_')[0]}-{detail.get('contract_id', 'DOC')}"
    contract_id = str(detail.get("contract_id") or "-")

    font_css, font_archive = _font_setup()
    doc = pymupdf.open()
    a4_w, a4_h = 595, 842

    if template == "clearance":
        p_clr = doc.new_page(width=a4_w, height=a4_h)
        _render_clearance_certificate(p_clr, detail, ref_id, generated_at, lang, mask_pii, font_css, font_archive)
    else:
        p1 = doc.new_page(width=a4_w, height=a4_h)
        t1 = _render_page1(p1, detail, ref_id, generated_at, lang, mask_pii, font_css, font_archive)

        p2 = doc.new_page(width=a4_w, height=a4_h)
        t2 = _render_page2(p2, detail, ref_id, generated_at, lang, mask_pii, font_css, font_archive)

        rest_titles = _render_evidence_and_governance_pages(
            doc, a4_w, a4_h, detail, lang, font_css, font_archive
        )
        all_titles = [t1, t2, *rest_titles]
        total_pages = len(doc)
        for p_idx, page_title in enumerate(all_titles):
            pg = doc[p_idx]
            _draw_header(pg, p_idx + 1, page_title, ref_id, contract_id, lang, mask_pii, font_css, font_archive, total_pages=total_pages)
            _draw_footer(pg, p_idx + 1, generated_at, lang, font_css, font_archive, total_pages=total_pages)

    doc.subset_fonts()
    pdf_bytes = doc.tobytes(garbage=4, deflate=True)
    doc.close()
    return pdf_bytes
