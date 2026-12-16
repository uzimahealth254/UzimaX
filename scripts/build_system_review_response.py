"""
IOUX System Review Response — product brand chrome (same grammar as registry PDFs).
Forest #0E1F1A · lime #D3F36B · mist #F4FBE3 · gold #F0C419 · slate #5A6B7D
Brand: IOU Exchange (not Uzima). Detail depth inspired by review docs; layout is IOUX.
"""
from pathlib import Path
from datetime import date

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    Flowable,
    HRFlowable,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

OUT = Path("docs/exports/IOUX-System-Review-Response.pdf")
TODAY = date.today().strftime("%d %B %Y")

FOREST = colors.HexColor("#0E1F1A")
LIME = colors.HexColor("#D3F36B")
MIST = colors.HexColor("#F4FBE3")
GOLD = colors.HexColor("#F0C419")
SLATE = colors.HexColor("#5A6B7D")
INK = colors.HexColor("#1A3A2E")
LINE = colors.HexColor("#D5E0D8")
PAPER = colors.HexColor("#F7F8F5")
WHITE = colors.white
DONE_BG = colors.HexColor("#E8F5E9")
PARTIAL_BG = colors.HexColor("#FFF8E1")

from srr_narrative import AGENDA, FOLLOW_UP, PLATFORM

class ForestHeader(Flowable):
    """Full-bleed forest bar + lime tick — same chrome as registry receipts."""

    def __init__(self, title: str, subtitle: str, doc_code: str, height=28 * mm):
        Flowable.__init__(self)
        self.title = title
        self.subtitle = subtitle
        self.doc_code = doc_code
        self._h = height

    def wrap(self, aw, ah):
        self._aw = aw
        return aw, self._h

    def draw(self):
        c = self.canv
        w, h = self._aw, self._h
        c.setFillColor(FOREST)
        c.rect(-16 * mm, 0, w + 32 * mm, h, fill=1, stroke=0)
        c.setFillColor(LIME)
        c.rect(-16 * mm, 0, w + 32 * mm, 2.2 * mm, fill=1, stroke=0)
        # mark
        s = 8
        x, y = 0, h - 22
        c.setFillColor(colors.HexColor("#0B1814"))
        c.roundRect(x, y, 40 * s / 10, 40 * s / 10, 3, fill=1, stroke=0)
        c.setStrokeColor(colors.HexColor("#F3FAF5"))
        c.setLineWidth(1.8)
        c.setLineCap(1)
        c.setLineJoin(1)
        # simplified U
        mx, my, sz = x + 4, y + 4, 12
        c.line(mx, my + sz, mx, my + 4)
        c.line(mx + sz, my + sz, mx + sz, my + 4)
        c.arc(mx, my, mx + sz, my + 10, 180, 180)
        c.setFillColor(LIME)
        c.circle(mx + sz + 1, my + sz - 1, 2.2, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#F3FAF5"))
        c.setFont("Helvetica-Bold", 11)
        c.drawString(x + 22, h - 14, "IOU Exchange")
        c.setFillColor(colors.HexColor("#A8C4B4"))
        c.setFont("Helvetica", 6.5)
        c.drawString(x + 22, h - 22, "TRADE RECEIVABLES SECURITISATION MANAGEMENT")
        c.setFillColor(LIME)
        c.setFont("Helvetica-Bold", 7.5)
        c.drawRightString(w, h - 12, self.doc_code)
        c.setFillColor(colors.HexColor("#A8C4B4"))
        c.setFont("Helvetica", 6.5)
        c.drawRightString(w, h - 22, self.subtitle[:48])


def styles():
    base = getSampleStyleSheet()
    return {
        "h1": ParagraphStyle(
            "h1", parent=base["Heading1"], fontName="Helvetica-Bold",
            fontSize=13, textColor=FOREST, spaceBefore=4, spaceAfter=8, leading=16,
        ),
        "doc_title": ParagraphStyle(
            "doc_title", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=16, textColor=FOREST, leading=20, spaceAfter=4,
        ),
        "doc_sub": ParagraphStyle(
            "doc_sub", parent=base["Normal"], fontName="Helvetica",
            fontSize=9, textColor=SLATE, leading=12, spaceAfter=10,
        ),
        "item_title": ParagraphStyle(
            "item_title", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=10.5, textColor=FOREST, leading=13, spaceBefore=2, spaceAfter=4,
        ),
        "label": ParagraphStyle(
            "label", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=8.5, textColor=FOREST, leading=11, spaceBefore=3, spaceAfter=2,
        ),
        "body": ParagraphStyle(
            "body", parent=base["Normal"], fontName="Helvetica",
            fontSize=9, textColor=INK, leading=12.4, alignment=TA_JUSTIFY, spaceAfter=4,
        ),
        "priority": ParagraphStyle(
            "priority", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=8.5, textColor=colors.HexColor("#8B4513"), spaceBefore=3, spaceAfter=2,
        ),
        "small": ParagraphStyle(
            "small", parent=base["Normal"], fontName="Helvetica",
            fontSize=7.5, textColor=SLATE, leading=10,
        ),
        "cell": ParagraphStyle(
            "cell", parent=base["Normal"], fontName="Helvetica",
            fontSize=7.8, textColor=FOREST, leading=10.5,
        ),
        "cell_b": ParagraphStyle(
            "cell_b", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=7.8, textColor=FOREST, leading=10.5,
        ),
        "exec": ParagraphStyle(
            "exec", parent=base["Normal"], fontName="Helvetica",
            fontSize=9, textColor=INK, leading=12.5, alignment=TA_JUSTIFY, spaceAfter=5,
        ),
        "mist_body": ParagraphStyle(
            "mist_body", parent=base["Normal"], fontName="Helvetica",
            fontSize=8.5, textColor=FOREST, leading=11.5, alignment=TA_JUSTIFY,
        ),
        "mist_h": ParagraphStyle(
            "mist_h", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=9, textColor=FOREST, spaceAfter=4,
        ),
        "footer": ParagraphStyle(
            "footer", parent=base["Normal"], fontName="Helvetica",
            fontSize=8, textColor=SLATE, alignment=TA_CENTER,
        ),
        "footer_b": ParagraphStyle(
            "footer_b", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=9, textColor=FOREST, alignment=TA_CENTER, spaceBefore=8, spaceAfter=3,
        ),
    }


def mist_box(heading: str, body: str, s, accent=LIME):
    content = [
        Paragraph(heading, s["mist_h"]),
        Paragraph(body, s["mist_body"]),
    ]
    t = Table([[content]], colWidths=[170 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), MIST),
        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("LINEBEFORE", (0, 0), (0, 0), 4, accent),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    return t


def gold_box(heading: str, body: str, s):
    return mist_box(heading, body, s, accent=GOLD)


def status_chip(status: str, s):
    bg = DONE_BG if status.startswith("Implemented") else PARTIAL_BG
    t = Table([[Paragraph(f"<b>Status:</b> {status}", s["cell"])]], colWidths=[170 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("BOX", (0, 0), (-1, -1), 0.4, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    return t


def item_block(ref, title, priority, status, observation, resolution, implementation, confirmation, s):
    # lime pill for ref
    pill = Table(
        [[Paragraph(f"<b>{ref}</b>", ParagraphStyle(
            "pill", fontName="Helvetica-Bold", fontSize=8, textColor=FOREST, alignment=TA_CENTER,
        ))]],
        colWidths=[14 * mm],
    )
    pill.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), LIME),
        ("BOX", (0, 0), (-1, -1), 0.3, FOREST),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("ROUNDEDCORNERS", [3, 3, 3, 3]),
    ]))
    head = Table(
        [[pill, Paragraph(title, s["item_title"])]],
        colWidths=[16 * mm, 154 * mm],
    )
    head.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]))
    blocks = [
        head,
        Paragraph("Observation", s["label"]),
        Paragraph(observation, s["body"]),
        Paragraph("Resolution", s["label"]),
        Paragraph(resolution, s["body"]),
        Paragraph("Implementation", s["label"]),
        Paragraph(implementation, s["body"]),
        Paragraph("Confirmation", s["label"]),
        Paragraph(confirmation, s["body"]),
        Paragraph(f"Priority: {priority}", s["priority"]),
        status_chip(status, s),
        Spacer(1, 8),
        HRFlowable(width="100%", thickness=0.5, color=LINE, spaceAfter=10),
    ]
    return blocks


def scoreboard(items, s):
    impl = sum(1 for i in items if i[3].startswith("Implemented"))
    part = len(items) - impl
    data = [
        [Paragraph("Classification", s["cell_b"]), Paragraph("Count", s["cell_b"]), Paragraph("Meaning", s["cell_b"])],
        [Paragraph("Implemented", s["cell"]), Paragraph(str(impl), s["cell"]),
         Paragraph("Ready to demonstrate. Joint operational dependencies appear in the status line where relevant.", s["cell"])],
        [Paragraph("Partially implemented", s["cell"]), Paragraph(str(part), s["cell"]),
         Paragraph("Core capability present; remaining external dependency or optional polish is stated in the response.", s["cell"])],
    ]
    t = Table(data, colWidths=[40 * mm, 18 * mm, 112 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), LIME),
        ("BACKGROUND", (0, 1), (-1, 1), DONE_BG),
        ("BACKGROUND", (0, 2), (-1, 2), PARTIAL_BG),
        ("GRID", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def on_page(canvas, doc):
    canvas.saveState()
    page_w, page_h = A4
    if doc.page == 1:
        # cover: full forest top band
        canvas.setFillColor(FOREST)
        canvas.rect(0, page_h - 36 * mm, page_w, 36 * mm, fill=1, stroke=0)
        canvas.setFillColor(LIME)
        canvas.rect(0, page_h - 38 * mm, page_w, 2.5 * mm, fill=1, stroke=0)
        # mark
        canvas.setFillColor(colors.HexColor("#0B1814"))
        canvas.roundRect(18 * mm, page_h - 30 * mm, 14 * mm, 14 * mm, 3, fill=1, stroke=0)
        canvas.setStrokeColor(colors.HexColor("#F3FAF5"))
        canvas.setLineWidth(1.6)
        canvas.setLineCap(1)
        x, y = 21 * mm, page_h - 27 * mm
        canvas.line(x, y + 8 * mm, x, y + 2 * mm)
        canvas.line(x + 7 * mm, y + 8 * mm, x + 7 * mm, y + 2 * mm)
        canvas.arc(x, y, x + 7 * mm, y + 5 * mm, 180, 180)
        canvas.setFillColor(LIME)
        canvas.circle(x + 8 * mm, y + 8 * mm, 1.8, fill=1, stroke=0)
        canvas.setFillColor(colors.HexColor("#F3FAF5"))
        canvas.setFont("Helvetica-Bold", 14)
        canvas.drawString(36 * mm, page_h - 22 * mm, "IOU Exchange")
        canvas.setFillColor(colors.HexColor("#A8C4B4"))
        canvas.setFont("Helvetica", 7)
        canvas.drawString(36 * mm, page_h - 28 * mm, "IOUX  ·  ioux.africa")
        canvas.setFillColor(LIME)
        canvas.setFont("Helvetica-Bold", 8)
        canvas.drawRightString(page_w - 18 * mm, page_h - 22 * mm, "IOUX-SRR-001")
    else:
        canvas.setFillColor(FOREST)
        canvas.rect(0, page_h - 14 * mm, page_w, 14 * mm, fill=1, stroke=0)
        canvas.setFillColor(LIME)
        canvas.rect(0, page_h - 16 * mm, page_w, 2 * mm, fill=1, stroke=0)
        canvas.setFillColor(colors.HexColor("#F3FAF5"))
        canvas.setFont("Helvetica", 7)
        canvas.drawString(16 * mm, page_h - 10 * mm, "IOU Exchange  |  System Review Response  |  Confidential")
        canvas.setFillColor(LIME)
        canvas.setFont("Helvetica-Bold", 7)
        canvas.drawRightString(page_w - 16 * mm, page_h - 10 * mm, f"Page {doc.page}")
        canvas.setStrokeColor(LINE)
        canvas.setLineWidth(0.4)
        canvas.line(16 * mm, 12 * mm, page_w - 16 * mm, 12 * mm)
        canvas.setFillColor(SLATE)
        canvas.setFont("Helvetica", 7)
        canvas.drawString(16 * mm, 7 * mm, "ioux.africa")
        canvas.drawRightString(page_w - 16 * mm, 7 * mm, TODAY)
    canvas.restoreState()


def build():
    s = styles()
    story = []

    # Cover content below forest band
    story.append(Spacer(1, 28 * mm))
    story.append(Paragraph("System Review Response<br/>&amp; Confirmation Guide", s["doc_title"]))
    story.append(Paragraph(
        "Meeting notes (14 December 2026) · Follow-up findings · Platform review feedback<br/>"
        "Implementation status, resolutions and verification procedures",
        s["doc_sub"],
    ))
    story.append(mist_box(
        "PURPOSE",
        "This document is the formal response of IOU Exchange to the IOUX System Review Meeting Notes of "
        "14 December 2026, the AfyaX IOUX Follow-Up System Review Findings, and the IOUX Platform Review "
        "and Development Feedback Report of 6 November 2026. Each matter is set out under four headings: "
        "the observation as recorded, the resolution adopted, the behaviour of the current build, and the "
        "procedure by which the item may be confirmed.",
        s,
    ))
    story.append(Spacer(1, 10))
    story.append(gold_box(
        "JOINT OPERATIONAL DEPENDENCIES",
        "(1) AfyaX lifecycle webhook URLs for iou.payment_updated / settled. "
        "(2) Funded SMPLY wallets and deliverable account-owner email addresses for live STK and withdraw. "
        "(3) Production email/SMS evidence for OTP delivery outside demonstration environments.",
        s,
    ))
    story.append(Spacer(1, 14))
    story.append(Paragraph("Prepared by IOU Exchange", s["footer_b"]))
    story.append(Paragraph(f"{TODAY}  ·  Confidential – For development review  ·  Doc IOUX-SRR-001", s["footer"]))
    story.append(PageBreak())

    story.append(Paragraph("1. Executive summary", s["h1"]))
    story.append(Paragraph(
        "The AfyaX–IOUX integration demonstrated in the September 2026 UAT remains the foundation of the "
        "current build: party and instrument intake, supplier opt-in, offers, disbursement, purchase webhook "
        "delivery and portal visibility. The December meeting notes and the attached review documents raised "
        "further requirements for workflow completeness, pricing transparency, configurable buyer consent, "
        "activity and webhook traceability, SMPLY Pay wallet integration, and correction of SPV offer "
        "submission failures.",
        s["exec"],
    ))
    story.append(Paragraph(
        "Those application items have been addressed as detailed in the sections that follow. Remaining "
        "joint steps are configuration and counterpart-system evidence (lifecycle URLs, funded SMPLY wallets, "
        "production OTP channels)—not open defects in the IOUX application code paths described below.",
        s["exec"],
    ))
    story.append(Paragraph("Meeting agenda scoreboard", s["label"]))
    story.append(scoreboard(AGENDA, s))

    story.append(PageBreak())
    story.append(Paragraph("2. Meeting agenda — detailed responses", s["h1"]))
    story.append(Paragraph(
        "Numbering follows the IOUX System Review Meeting Notes dated 14 December 2026. "
        "Items N1 to N3 are the new findings recorded at that meeting. Each entry is self-contained: "
        "Observation, Resolution, Implementation and Confirmation.",
        s["small"],
    ))
    story.append(Spacer(1, 6))
    for row in AGENDA:
        story.extend(item_block(*row, s))

    story.append(PageBreak())
    story.append(Paragraph("3. Follow-up system review findings (2.1–2.16)", s["h1"]))
    story.append(Paragraph(
        "Source: AfyaX IOUX Follow-Up System Review Findings. Each finding is answered in full against "
        "the recommended action in that document. Where a finding coincides with a meeting item, the "
        "account is restated so that this section may be read on its own.",
        s["small"],
    ))
    story.append(Spacer(1, 6))
    for row in FOLLOW_UP:
        story.extend(item_block(*row, s))

    story.append(PageBreak())
    story.append(Paragraph("4. Platform review report (sections 4–6)", s["h1"]))
    story.append(Paragraph(
        "Source: IOUX Platform Review &amp; Development Feedback Report (6 November 2026).",
        s["small"],
    ))
    story.append(Spacer(1, 6))
    for row in PLATFORM:
        story.extend(item_block(*row, s))

    story.append(PageBreak())
    story.append(Paragraph("5. Recommended verification sequence", s["h1"]))
    story.append(Paragraph(
        "Suggested order for an efficient joint walkthrough. Each block maps to multiple numbered items above.",
        s["body"],
    ))
    steps = [
        ("A", "Consent &amp; pricing", "Admin → Programmes (buyer sale consent). Supplier confirm modal. Pricing docs. Agenda 10, 11, 13."),
        ("B", "Partner API", "POST /external/opt-ins → GET offers → POST respond → Supplier Activity. Agenda 1, 4, N1."),
        ("C", "SPV offers", "Make offer in-band → supplier Pending SPV offers → out-of-band error. Agenda 4, N2."),
        ("D", "Settlement", "PSP settlement disclosure → Complete purchase → Payments → purchase webhook. Agenda 2, 12."),
        ("E", "SMPLY Pay", "Link wallet → STK deposit → optional M-Pesa withdraw OTP. Agenda 3."),
        ("F", "Traceability", "Integrations deliveries → induced failure → webhook.delivery_failed. Agenda N3, 5."),
        ("G", "Documents &amp; access", "IOU Documents → Signatories → Projects claim key → password reset."),
    ]
    data = [[Paragraph(h, s["cell_b"]) for h in ["Block", "Focus", "Procedure"]]]
    for a, b, c in steps:
        data.append([Paragraph(a, s["cell"]), Paragraph(b, s["cell"]), Paragraph(c, s["cell"])])
    t = Table(data, colWidths=[16 * mm, 36 * mm, 118 * mm], repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), LIME),
        ("GRID", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, MIST]),
    ]))
    story.append(t)

    story.append(Spacer(1, 12))
    story.append(Paragraph("6. Supporting references", s["h1"]))
    story.append(Paragraph(
        "docs/PRICING_DISCOUNT.md · docs/AFYAX_API_FOR_SULE.md · docs/exports/AFYAX-API-For-Sule.pdf · "
        "docs/exports/IOUX-Terms-and-Calculations.pdf · docs/MEETING_READINESS_SULE.md · "
        "docs/AFYAX_FOLLOW_UP_FINDINGS_RESPONSE.md · docs/IOUX_PARTNER_API_HANDBOOK.md",
        s["body"],
    ))
    story.append(Spacer(1, 10))
    story.append(Paragraph("7. Acceptance", s["h1"]))
    story.append(Paragraph(
        "Please mark each Implemented item as accepted once the confirmation procedure has been "
        "executed successfully, or return residual defects with the IOU registry identifier, API "
        "route, HTTP status code and response body. For Partially implemented items, please confirm "
        "whether the stated joint dependency is accepted as outside the current software delivery "
        "boundary, or request a scoped change.",
        s["exec"],
    ))
    story.append(Spacer(1, 14))
    story.append(HRFlowable(width="100%", thickness=2, color=FOREST, spaceAfter=4))
    story.append(HRFlowable(width="100%", thickness=3, color=LIME, spaceAfter=10))
    story.append(Paragraph("Prepared by IOU Exchange", s["footer_b"]))
    story.append(Paragraph(f"{TODAY}  ·  Confidential  ·  Doc IOUX-SRR-001  ·  ioux.africa", s["footer"]))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(OUT),
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=22 * mm,
        bottomMargin=16 * mm,
        title="IOUX System Review Response & Confirmation Guide",
        author="IOU Exchange",
    )
    doc.build(story, onFirstPage=on_page, onLaterPages=on_page)
    print(f"Wrote {OUT.resolve()}")


if __name__ == "__main__":
    build()
