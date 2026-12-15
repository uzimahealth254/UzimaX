"""Build IOUX terms & calculations cheat-sheet PDF."""
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

OUT = Path("docs/exports/IOUX-Terms-and-Calculations.pdf")
FOREST = colors.HexColor("#0E1F1A")
GOLD = colors.HexColor("#8B7355")
CREAM = colors.HexColor("#F7F4EF")
SOFT = colors.HexColor("#E8F0EA")
WARN = colors.HexColor("#FFF4E5")
LINE = colors.HexColor("#C9D4CC")


def styles():
    base = getSampleStyleSheet()
    return {
        "brand": ParagraphStyle("brand", parent=base["Normal"], fontName="Helvetica-Bold",
                                fontSize=11, textColor=GOLD, alignment=TA_CENTER, spaceAfter=6),
        "title": ParagraphStyle("title", parent=base["Normal"], fontName="Helvetica-Bold",
                                fontSize=22, textColor=FOREST, alignment=TA_CENTER, leading=28, spaceAfter=8),
        "sub": ParagraphStyle("sub", parent=base["Normal"], fontName="Helvetica",
                              fontSize=11, textColor=FOREST, alignment=TA_CENTER, leading=15, spaceAfter=10),
        "h1": ParagraphStyle("h1", parent=base["Heading1"], fontName="Helvetica-Bold",
                             fontSize=14, textColor=FOREST, spaceBefore=4, spaceAfter=8, leading=18),
        "h2": ParagraphStyle("h2", parent=base["Heading2"], fontName="Helvetica-Bold",
                             fontSize=11.5, textColor=FOREST, spaceBefore=10, spaceAfter=5, leading=15),
        "body": ParagraphStyle("body", parent=base["Normal"], fontName="Helvetica",
                               fontSize=9.5, textColor=FOREST, leading=13, alignment=TA_JUSTIFY, spaceAfter=5),
        "formula": ParagraphStyle("formula", parent=base["Normal"], fontName="Courier",
                                  fontSize=9, textColor=FOREST, leading=12, spaceAfter=4, leftIndent=4),
        "small": ParagraphStyle("small", parent=base["Normal"], fontName="Helvetica",
                                fontSize=8, textColor=colors.HexColor("#5A6B7D"), leading=11, spaceAfter=3),
        "cell": ParagraphStyle("cell", parent=base["Normal"], fontName="Helvetica",
                               fontSize=8.2, textColor=FOREST, leading=11),
        "cell_b": ParagraphStyle("cell_b", parent=base["Normal"], fontName="Helvetica-Bold",
                                 fontSize=8.2, textColor=FOREST, leading=11),
        "tip": ParagraphStyle("tip", parent=base["Normal"], fontName="Helvetica",
                              fontSize=9, textColor=FOREST, leading=12),
    }


def callout(text, bg, s):
    t = Table([[Paragraph(text, s["tip"])]], colWidths=[170 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    return t


def table(headers, rows, s, widths=None):
    data = [[Paragraph(h, s["cell_b"]) for h in headers]]
    for row in rows:
        data.append([Paragraph(str(c), s["cell"]) for c in row])
    t = Table(data, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), SOFT),
        ("GRID", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    return t


def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(LINE)
    canvas.line(18 * mm, 12 * mm, A4[0] - 18 * mm, 12 * mm)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(colors.HexColor("#5A6B7D"))
    canvas.drawString(18 * mm, 7 * mm, "IOU Exchange — Terms & Calculations (internal cheat sheet)")
    canvas.drawRightString(A4[0] - 18 * mm, 7 * mm, f"Page {doc.page}")
    canvas.restoreState()


def build():
    s = styles()
    story = []

    story.append(Spacer(1, 28 * mm))
    story.append(Paragraph("IOU EXCHANGE", s["brand"]))
    story.append(Paragraph("Terms &amp; Calculations\nCheat Sheet", s["title"]))
    story.append(Paragraph(
        "Face value, discount, purchase price, fees, supplier net, programmes, bps — "
        "and the exact formulas the system uses.<br/>Updated 15 Dec 2026 · for demos and Sule walkthroughs",
        s["sub"],
    ))
    story.append(callout(
        "<b>One-line story:</b> The buyer owes the <b>face</b> later. The SPV buys that promise early at a "
        "<b>purchase price</b> (face minus discount). The supplier receives <b>net proceeds</b> "
        "(purchase price minus their share of sale fees). At maturity the buyer still pays the full face "
        "(to the SPV path).",
        CREAM, s,
    ))
    story.append(PageBreak())

    # Glossary
    story.append(Paragraph("1. Glossary — every money word", s["h1"]))
    story.append(table(
        ["Term", "Also called", "Plain meaning"],
        [
            ["Face value", "Invoice amount, gross, principal of the IOU",
             "Full amount on the invoice — what the buyer owes at maturity."],
            ["Listed amount", "Amount for sale",
             "How much of the face is put up for financing (can be less than full face)."],
            ["Principal", "Often used loosely for face",
             "In IOUX docs, prefer <b>face value</b>. “Principal” usually means the full receivable amount, not the discounted cash paid early."],
            ["Tenor", "Days to maturity",
             "Days from issue date to due date. Longer tenor → slightly higher default discount %."],
            ["Discount %", "Discount rate",
             "How much cheaper the SPV buys vs face. 5% of 100,000 = 5,000 discount."],
            ["Discount amount", "Haircut (cash)",
             "Face − purchase price. SPV’s gross margin before fees."],
            ["Purchase price", "Offer price, SPV buy amount",
             "What the SPV agrees to pay for the receivable = face × (1 − discount%/100)."],
            ["Sale fees / assignment fees", "Platform fees on sale",
             "Fees calculated on <b>face</b> when the sale is recorded (not on purchase price)."],
            ["Supplier fee share", "Half of fees",
             "round(fee total ÷ 2) — deducted from purchase price to get supplier net."],
            ["Supplier net / net proceeds", "What vendor receives",
             "Purchase price − supplier fee share. This is what disbursement aims to pay."],
            ["bps (basis points)", "—",
             "1% = 100 bps. 50 bps = 0.50%. 25 bps = 0.25%."],
            ["Programme", "Facility / rulebook",
             "Buyer (or open-market) envelope: exposure limit, max tenor, discount band min–max, consent rules."],
            ["Discount band", "Programme min/max %",
             "Allowed discount range (e.g. 3.5%–6.5%). Formula and SPV offers are clamped/checked against it."],
            ["Escrow / PSP settlement", "Hold / release legs",
             "Workflow record of disbursement &amp; collection. Cash moves via PSP/bank, not IOUX itself."],
            ["Disbursed", "Purchase completed",
             "Supplier has been paid (net). Sale active."],
            ["Settled", "Fully repaid",
             "Buyer/path has paid outstanding to zero; cycle closed."],
            ["Outstanding balance", "Remaining face owed",
             "What is still unpaid against the IOU after repayments."],
        ],
        s,
        widths=[38 * mm, 40 * mm, 92 * mm],
    ))
    story.append(PageBreak())

    # Formulas
    story.append(Paragraph("2. Formulas (copy these)", s["h1"]))

    story.append(Paragraph("2.1 Default discount % (no SPV offer)", s["h2"]))
    story.append(Paragraph(
        "When there is no negotiated offer, IOUX recommends:",
        s["body"],
    ))
    story.append(Paragraph("recommendedDiscount%  =  4  +  (tenorDays / 30) × 0.35", s["formula"]))
    story.append(Paragraph(
        "Then clamp into the active programme band (min … max). "
        "Example: tenor 21 days → 4 + (21/30)×0.35 ≈ <b>4.25%</b>. That is calculated, not a hard-coded mystery rate.",
        s["body"],
    ))

    story.append(Paragraph("2.2 Purchase price from discount", s["h2"]))
    story.append(Paragraph("purchasePrice  =  round( face × (1 − discount% / 100) )", s["formula"]))
    story.append(Paragraph("discountAmount  =  face − purchasePrice", s["formula"]))
    story.append(Paragraph(
        "If an SPV offer exists and is accepted, that offer’s purchase price / discount <b>replaces</b> the formula.",
        s["body"],
    ))

    story.append(Paragraph("2.3 Sale fees (seed defaults — Admin → Fees can change these)", s["h2"]))
    story.append(table(
        ["Fee", "Rate / amount", "On what", "When"],
        [
            ["platform_spread", "50 bps = 0.50%", "Face value", "At sale"],
            ["transaction_pct", "25 bps = 0.25%", "Face value", "At sale"],
            ["flat_fee", "KES 500", "Per sale", "At sale"],
            ["per_payment_pct", "10 bps = 0.10%", "Each repayment amount", "Later, on buyer payments"],
            ["programme_admin", "15 bps (often inactive)", "—", "Ignore if inactive"],
        ],
        s,
        widths=[36 * mm, 36 * mm, 40 * mm, 58 * mm],
    ))
    story.append(Spacer(1, 3 * mm))
    story.append(Paragraph("feeTotal (at sale)  =  sum of active sale fees on face", s["formula"]))
    story.append(Paragraph("supplierFeeShare  =  round( feeTotal / 2 )", s["formula"]))
    story.append(Paragraph("supplierNet / netProceeds  =  purchasePrice − supplierFeeShare", s["formula"]))
    story.append(callout(
        "<b>Important:</b> Fees are computed on <b>face</b>, not on purchase price. "
        "Supplier only bears half of the sale fee total. Flat KES 500 hurts small IOUs more than large ones.",
        WARN, s,
    ))

    story.append(Paragraph("2.4 Worked example — face 100,000 · tenor 60 days · formula path", s["h2"]))
    story.append(Paragraph(
        "Discount % ≈ 4 + (60/30)×0.35 = 4 + 0.70 = <b>4.70%</b><br/>"
        "Purchase price ≈ 100,000 × (1 − 0.047) = <b>95,300</b><br/>"
        "Discount amount = 100,000 − 95,300 = <b>4,700</b><br/>"
        "Fees on face: 0.50%→500 + 0.25%→250 + flat 500 = <b>1,250</b><br/>"
        "Supplier fee share = round(1,250/2) = <b>625</b><br/>"
        "Supplier net = 95,300 − 625 = <b>KES 94,675</b>",
        s["body"],
    ))

    story.append(Paragraph("2.5 Worked example — negotiated offer overrides formula", s["h2"]))
    story.append(Paragraph(
        "Face 100,000. SPV offers <b>5.00%</b> (within programme band).<br/>"
        "Purchase price = 100,000 × 0.95 = <b>95,000</b><br/>"
        "Same fees 1,250 → supplier share 625 → net = <b>94,375</b><br/>"
        "The formula’s 4.70% is ignored once this offer is accepted.",
        s["body"],
    ))
    story.append(PageBreak())

    # Who decides
    story.append(Paragraph("3. Who decides the numbers", s["h1"]))
    story.append(table(
        ["Decision", "Who", "Where"],
        [
            ["Default formula (4% + tenor)", "Platform code defaults", "server/lib/pricing.ts"],
            ["Allowed discount band &amp; tenor", "Admin / programme owner", "Admin → Programmes"],
            ["Negotiated discount %", "SPV", "Make offer (portal) or POST /api/v1/offers"],
            ["Accept / decline that price", "Supplier", "Opt-in / offer accept (or AfyaX partner API)"],
            ["Skip buyer sale-consent OTP", "Programme flag", "Admin → Programmes → Buyer sale consent"],
            ["Fee rates / flat fees", "Admin", "Admin → Fees"],
        ],
        s,
        widths=[55 * mm, 45 * mm, 70 * mm],
    ))
    story.append(Spacer(1, 4 * mm))
    story.append(Paragraph(
        "AfyaX partner API does <b>not</b> set SPV discount by design — it lists and accepts/declines offers. "
        "SPV owns pricing.",
        s["body"],
    ))

    # Presenting sentences
    story.append(Paragraph("4. Sentences you can say in the meeting", s["h1"]))
    story.append(Paragraph(
        "<b>Face vs what the vendor gets:</b> “Face value is what the buyer owes at maturity; "
        "the vendor’s early cash is purchase price minus half the sale fees — so it is intentionally "
        "less than face, not an unexplained loss.”",
        s["body"],
    ))
    story.append(Paragraph(
        "<b>4.25%:</b> “That is the default tenor formula — about 4% plus 0.35% per 30 days — "
        "clamped to the programme band; a negotiated SPV offer replaces it.”",
        s["body"],
    ))
    story.append(Paragraph(
        "<b>Programme:</b> “A programme is the financing rulebook for a buyer or market — "
        "exposure, tenor, discount band, and whether buyer sale consent is required.”",
        s["body"],
    ))
    story.append(Paragraph(
        "<b>bps:</b> “Fifty basis points means half a percent of face.”",
        s["body"],
    ))

    story.append(Spacer(1, 6 * mm))
    story.append(callout(
        "<b>Quick memory chain:</b> Face → Discount % → Purchase price → Fees on face → "
        "Half fees off purchase → Supplier net → Disbursed. Later: buyer pays face path → Settled.",
        SOFT, s,
    ))
    story.append(Spacer(1, 4 * mm))
    story.append(Paragraph(
        "Internal reference only. Live fee rows and programme bands on the deployed environment "
        "override seed defaults if Admin has changed them.",
        s["small"],
    ))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(OUT),
        pagesize=A4,
        leftMargin=18 * mm,
        rightMargin=18 * mm,
        topMargin=16 * mm,
        bottomMargin=18 * mm,
        title="IOUX Terms and Calculations",
        author="IOU Exchange",
    )
    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    print(f"Wrote {OUT.resolve()}")


if __name__ == "__main__":
    build()
