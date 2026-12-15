"""Private behind-the-screen cue cards for Alfred (not for external share)."""
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor, white
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
    KeepTogether,
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "exports" / "Alfred-Personal-Walkthrough-Cue-Cards.pdf"

W, H = A4
MARGIN = 12 * mm

NAVY = HexColor("#0B1F33")
TEAL = HexColor("#0E7C7B")
AMBER = HexColor("#C47A16")
SLATE = HexColor("#334155")
LIGHT = HexColor("#F1F5F9")
SOFT = HexColor("#E2E8F0")
RED = HexColor("#B91C1C")
GREEN = HexColor("#166534")
ORANGE_BG = HexColor("#FFF7ED")
ORANGE_GRID = HexColor("#FDBA74")
FOOTER_GRAY = HexColor("#64748B")

styles = getSampleStyleSheet()
styles.add(
    ParagraphStyle(
        name="CoverTitle",
        fontName="Helvetica-Bold",
        fontSize=22,
        textColor=NAVY,
        leading=26,
        alignment=TA_LEFT,
        spaceAfter=6,
    )
)
styles.add(
    ParagraphStyle(
        name="CoverSub",
        fontName="Helvetica",
        fontSize=11,
        textColor=SLATE,
        leading=15,
        spaceAfter=4,
    )
)
styles.add(
    ParagraphStyle(
        name="StepHead",
        fontName="Helvetica-Bold",
        fontSize=14,
        textColor=NAVY,
        leading=18,
        spaceBefore=2,
        spaceAfter=4,
    )
)
styles.add(
    ParagraphStyle(
        name="Label",
        fontName="Helvetica-Bold",
        fontSize=9,
        textColor=TEAL,
        leading=11,
        spaceBefore=2,
        spaceAfter=1,
    )
)
styles.add(
    ParagraphStyle(
        name="Body",
        fontName="Helvetica",
        fontSize=10,
        textColor=SLATE,
        leading=13,
        spaceAfter=2,
    )
)
styles.add(
    ParagraphStyle(
        name="Say",
        fontName="Helvetica-Oblique",
        fontSize=10.5,
        textColor=NAVY,
        leading=14,
        spaceAfter=2,
    )
)
styles.add(
    ParagraphStyle(
        name="Tab",
        fontName="Helvetica-Bold",
        fontSize=11,
        textColor=AMBER,
        leading=14,
        spaceAfter=2,
    )
)
styles.add(
    ParagraphStyle(
        name="Tiny",
        fontName="Helvetica",
        fontSize=8,
        textColor=SLATE,
        leading=10,
    )
)
styles.add(
    ParagraphStyle(
        name="Warn",
        fontName="Helvetica-Bold",
        fontSize=9.5,
        textColor=RED,
        leading=12,
    )
)
styles.add(
    ParagraphStyle(
        name="SecTitle",
        fontName="Helvetica-Bold",
        fontSize=12,
        textColor=white,
        leading=14,
        alignment=TA_LEFT,
    )
)
styles.add(
    ParagraphStyle(
        name="WhiteTiny",
        fontName="Helvetica-Bold",
        fontSize=8,
        textColor=white,
        leading=10,
    )
)


def banner(text: str):
    data = [[Paragraph(text, styles["SecTitle"])]]
    t = Table(data, colWidths=[W - 2 * MARGIN])
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]
        )
    )
    return t


def cue_box(go_to: str, show: str, say: str, tip: str | None = None):
    rows = [
        [Paragraph("GO TO", styles["Label"]), Paragraph(go_to, styles["Tab"])],
        [Paragraph("SHOW", styles["Label"]), Paragraph(show, styles["Body"])],
        [Paragraph("SAY", styles["Label"]), Paragraph(f"“{say}”", styles["Say"])],
    ]
    if tip:
        rows.append([Paragraph("TIP", styles["Label"]), Paragraph(tip, styles["Tiny"])])
    t = Table(rows, colWidths=[18 * mm, W - 2 * MARGIN - 18 * mm])
    t.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), LIGHT),
                ("BOX", (0, 0), (-1, -1), 0.6, SOFT),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("LINEBELOW", (0, 0), (-1, -2), 0.3, SOFT),
            ]
        )
    )
    return t


def step_block(num: str, title: str, finding: str, go_to: str, show: str, say: str, tip: str | None = None):
    head = Paragraph(f"<font color='#0E7C7B'>{num}</font>  {title}", styles["StepHead"])
    tag = Paragraph(f"<font size='8' color='#64748B'>Maps to: {finding}</font>", styles["Tiny"])
    return KeepTogether([head, tag, Spacer(1, 2), cue_box(go_to, show, say, tip), Spacer(1, 8)])


def add_footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(FOOTER_GRAY)
    canvas.drawString(MARGIN, 8 * mm, "Alfred private walkthrough — Dec 2026 — not for external share")
    canvas.drawRightString(W - MARGIN, 8 * mm, f"Page {doc.page}")
    canvas.restoreState()


def build():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    story = []

    story.append(banner("PRIVATE — Alfred cue cards (not for Sule)"))
    story.append(Spacer(1, 8))
    story.append(Paragraph("Behind-the-screen walkthrough", styles["CoverTitle"]))
    story.append(
        Paragraph(
            "Ordered guide of changes closed against David Sule / AfyaX findings. "
            "Use on a second screen. Large GO TO → SHOW → SAY blocks. "
            "Portal: <b>http://localhost:5174</b> · API health: <b>/api/v1/health</b>.",
            styles["CoverSub"],
        )
    )
    story.append(Spacer(1, 4))
    story.append(
        Paragraph(
            "<b>Password (all demos):</b> Uzima2026! &nbsp;&nbsp; "
            "<b>OTP:</b> tap Request OTP → use Demo code shown in UI.",
            styles["Body"],
        )
    )

    logins = [
        [
            Paragraph("<b>Role</b>", styles["WhiteTiny"]),
            Paragraph("<b>Email</b>", styles["WhiteTiny"]),
            Paragraph("<b>Org</b>", styles["WhiteTiny"]),
        ],
        [
            Paragraph("Admin", styles["Tiny"]),
            Paragraph("admin@ioux.africa", styles["Tiny"]),
            Paragraph("Platform", styles["Tiny"]),
        ],
        [
            Paragraph("Buyer", styles["Tiny"]),
            Paragraph("buyer@ioux.africa", styles["Tiny"]),
            Paragraph("Insurance A", styles["Tiny"]),
        ],
        [
            Paragraph("Supplier", styles["Tiny"]),
            Paragraph("supplier@ioux.africa", styles["Tiny"]),
            Paragraph("Supplier 1", styles["Tiny"]),
        ],
        [
            Paragraph("SPV", styles["Tiny"]),
            Paragraph("spv@ioux.africa", styles["Tiny"]),
            Paragraph("Capital SPV", styles["Tiny"]),
        ],
    ]
    lt = Table(logins, colWidths=[25 * mm, 55 * mm, 70 * mm])
    lt.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("BACKGROUND", (0, 1), (-1, -1), LIGHT),
                ("GRID", (0, 0), (-1, -1), 0.4, SOFT),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    story.append(lt)
    story.append(Spacer(1, 6))
    story.append(
        Paragraph(
            "<b>Presentation order:</b> Admin config → Supplier pricing/opt-in → Activity/API → "
            "SPV offer → Accept → Consent/skip → PSP settlement → Payments → Signatures → Integrations → Wrap.",
            styles["Body"],
        )
    )
    story.append(
        Paragraph(
            "Do <b>not</b> claim live funded SMPLY rails, AfyaX lifecycle delivery, or production OTP email/SMS — those still need Sule.",
            styles["Warn"],
        )
    )

    story.append(Spacer(1, 10))
    story.append(banner("PART A — Config & pricing (start here)"))
    story.append(Spacer(1, 6))

    story.append(
        step_block(
            "01",
            "Buyer sale consent toggle",
            "Finding #11 / programme flag requireBuyerSaleConsent",
            "Login Admin → left nav <b>Programmes</b>",
            "Open a programme row. Point at <b>Buyer sale consent (negotiated)</b> toggle / Required vs Skipped.",
            "When AfyaX already holds buyer commitment, we can skip negotiated buyer OTP per programme. Default stays Required.",
            "Flip once to show it sticks; flip back to Required before live demo flow if you need consent inbox later.",
        )
    )

    story.append(
        step_block(
            "02",
            "Why reviewers see 4.25%",
            "Findings 2.3 / #10 / #13 — PRICING_DISCOUNT.md",
            "Stay Admin → <b>Fees</b> (optional) OR just speak from memory on next supplier screen",
            "No need to open code. If asked: formula = 4% + (tenorDays/30)×0.35, clamped to programme band.",
            "4.25% is a calculated default for ~21-day tenor — not a hard-coded commercial rate. Negotiated SPV offer price wins when present.",
            "Have docs/PRICING_DISCOUNT.md open if they dig in.",
        )
    )

    story.append(PageBreak())
    story.append(banner("PART B — Supplier sees truth (opt-in + activity)"))
    story.append(Spacer(1, 6))

    story.append(
        step_block(
            "03",
            "Opt-in modal: face / discount / fees / net",
            "Findings 2.3, 2.4 — offer price in opt-in confirmation",
            "Logout → Supplier (supplier@ioux.africa) → <b>Opt-in Inbox</b>",
            "Open a pending buyer-posted IOU. In the confirm modal show Face, Discount %, Discount amount, Net proceeds.",
            "Before the supplier commits, they see the economics. If an SPV offer exists, that purchase price replaces the formula quote.",
            "OTP: Request OTP → paste Demo code. Partial sale: amount to sell ≤ face.",
        )
    )

    story.append(
        step_block(
            "04",
            "Organisation activity shows partner API actions",
            "N1 — opt_in.api / offer.api_* scoped to supplier org",
            "Supplier → left nav <b>Activity</b>",
            "Look for rows like partner opt-in / API-driven actions. Subtitle: portal + partner API + failed webhooks; other orgs never shown.",
            "AfyaX-driven opt-ins are no longer invisible — they land in this supplier’s organisation activity with org scoping fixed.",
            "If seed is quiet, say: after POST /external/opt-ins this is where the audit appears.",
        )
    )

    story.append(
        step_block(
            "05",
            "Payments visibility for supplier",
            "Findings 2.7, 2.9 — categories / direction",
            "Supplier → <b>Payments</b>",
            "Show disbursements vs repayments / fee lines (e.g. commission_fee). Open a row → deep link toward IOU detail if available.",
            "Supplier can see money movement categories and direction — disbursement and collection are not mixed into one opaque list.",
            "Keep it short; deep dive later on SPV PSP settlement.",
        )
    )

    story.append(PageBreak())
    story.append(banner("PART C — Offer → accept → consent → purchase"))
    story.append(Spacer(1, 6))

    story.append(
        step_block(
            "06",
            "SPV makes an offer (Available = bid-ready only)",
            "Wave 2 + findings 2.5 multiple offers",
            "Logout → SPV → <b>Offers</b> → Available tab",
            "Pick an eligible IOU → calculator → submit discount / purchase price. Note Buyer column on the desk.",
            "Available is bid-ready paper only — not confused with already opted-in stock. Supplier accepts in their portal with OTP.",
            "If submit errors: capture IOU id + API error code for Sule — do not invent a fix mid-call.",
        )
    )

    story.append(
        step_block(
            "07",
            "Supplier accepts SPV offer",
            "Wave 5 — Opt-in & offers inbox",
            "Supplier → <b>Opt-in Inbox</b> (pending SPV offers) or open invoice detail with pending offer",
            "Accept → Request OTP → Demo code → confirm. Show terms again (price / net).",
            "Same checker OTP pattern as buyer verification — maker/checker discipline on sale.",
            None,
        )
    )

    story.append(
        step_block(
            "08",
            "Buyer consent — or skip when programme allows",
            "Finding #11 — configurable buyer approval",
            "Buyer → <b>Consent</b>  OR  skip this tab if you set programme to Skipped in step 01",
            "If Required: open pending consent → OTP sign. If Skipped: jump straight to settlement and say AfyaX already held commitment.",
            "Consent is programme-configurable. We do not hard-force buyer OTP when the partner already has commitment.",
            "Incognito/separate session for buyer so cookies do not clash.",
        )
    )

    story.append(
        step_block(
            "09",
            "PSP settlement (not ‘IOUX holds cash’)",
            "Finding #12 / 2.8 — escrow separation",
            "SPV → left nav <b>PSP settlement</b> (was Escrow)",
            "Read the page copy: escrow is external (PSP/bank); IOUX records legs. Point at Release disbursement / instalment columns. Prefer <b>Complete purchase payment</b> on IOU detail for the release path.",
            "IOUX is the registry and audit trail. Cash moves through the licensed PSP — we do not pretend the portal is the bank.",
            "Also visible under Admin → PSP settlement.",
        )
    )

    story.append(PageBreak())
    story.append(banner("PART D — Documents, signatures, admin proof"))
    story.append(Spacer(1, 6))

    story.append(
        step_block(
            "10",
            "IOU detail: schedule, payments strip, documents",
            "Findings 2.6, 2.14 + Wave 3",
            "SPV → <b>IOU Registry</b> → open one financed IOU",
            "Show lifecycle, instalment schedule (or empty state), Payments strip, documents (purchase note / disbursement receipt PDFs).",
            "Purchase journey includes disbursement: Complete purchase payment posts the payment, attaches receipt, and is what fires the AfyaX purchase webhook when wired.",
            "If receipt PDF exists, open it briefly — signature stamp appears when specimen exists.",
        )
    )

    story.append(
        step_block(
            "11",
            "Digital signature specimen",
            "Finding 2.13",
            "Any role → <b>Profile</b> → Signatories",
            "Show upload PNG/JPG and/or draw pad. Mention stamps land on purchase note + disbursement receipt.",
            "Authorised signatories can store a specimen so documents leave the platform looking like executed paper.",
            "Do not spend more than 30 seconds unless they ask.",
        )
    )

    story.append(
        step_block(
            "12",
            "Admin Integrations — deliveries + failures",
            "N3 failed webhooks + #5 iou.payment_updated",
            "Admin → <b>Integrations</b>",
            "Webhook delivery table. Point at success rows and any failed rows + Retry. Mention audit also writes webhook.delivery_failed for platform + buyer + supplier orgs.",
            "Outbound payment updates now emit iou.payment_updated when the lifecycle URL and event are enabled. Failures are visible here — not silent.",
            "Honest line: delivery to AfyaX still needs their lifecycle URLs configured.",
        )
    )

    story.append(
        step_block(
            "13",
            "Admin activity / workflow (optional if time)",
            "Findings 2.15, 2.16",
            "Admin → <b>Activity logs</b> then <b>Workflow</b>",
            "Cross-tenant activity for ops; workflow for ‘where is this IOU?’",
            "Ops has a dedicated trail — portals also have their own Activity tabs scoped to the org.",
            "Skip if the room is already convinced.",
        )
    )

    story.append(PageBreak())
    story.append(banner("PART E — Wrap & what still needs Sule"))
    story.append(Spacer(1, 6))

    story.append(Paragraph("14  Close the story (60–90 seconds)", styles["StepHead"]))
    story.append(Paragraph("SAY", styles["Label"]))
    story.append(
        Paragraph(
            "“Against your follow-up findings we closed supplier opt-in + offer APIs, pricing transparency, "
            "disbursement in the purchase journey, payments separation, configurable buyer consent, "
            "PSP settlement framing, activity for API actions, and failed-webhook visibility. "
            "Payment-update and purchase webhook signing are implemented on our side.”",
            styles["Say"],
        )
    )
    story.append(Spacer(1, 6))

    story.append(Paragraph("Still needs Sule / joint demo — do not over-promise", styles["StepHead"]))
    still = [
        [
            Paragraph("<b>#</b>", styles["WhiteTiny"]),
            Paragraph("<b>Open item</b>", styles["WhiteTiny"]),
            Paragraph("<b>What you say</b>", styles["WhiteTiny"]),
        ],
        [
            Paragraph("1", styles["Tiny"]),
            Paragraph("Funded SMPLY wallet top-up + keys for live money", styles["Tiny"]),
            Paragraph("Scaffold is ready; live cash path needs funded sandbox wallet.", styles["Tiny"]),
        ],
        [
            Paragraph("2", styles["Tiny"]),
            Paragraph("AfyaX lifecycle webhook URLs (sandbox + prod)", styles["Tiny"]),
            Paragraph("iou.payment_updated / settled land only once URLs + events are on.", styles["Tiny"]),
        ],
        [
            Paragraph("3", styles["Tiny"]),
            Paragraph("Outbound API key / signature confirm on purchase", styles["Tiny"]),
            Paragraph("We send X-IOUX-Signature; need AfyaX confirm they verify.", styles["Tiny"]),
        ],
        [
            Paragraph("4", styles["Tiny"]),
            Paragraph("Live OTP email/SMS on production", styles["Tiny"]),
            Paragraph("Demo OTP is local/dev only — production channels separate.", styles["Tiny"]),
        ],
        [
            Paragraph("5", styles["Tiny"]),
            Paragraph("Any SPV offer submit error", styles["Tiny"]),
            Paragraph("Reproduce with IOU id + API error code together.", styles["Tiny"]),
        ],
    ]
    st = Table(still, colWidths=[10 * mm, 70 * mm, 90 * mm])
    st.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), AMBER),
                ("BACKGROUND", (0, 1), (-1, -1), ORANGE_BG),
                ("GRID", (0, 0), (-1, -1), 0.4, ORANGE_GRID),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    story.append(st)

    story.append(Spacer(1, 10))
    story.append(banner("ONE-PAGE CHEAT — click path only"))
    story.append(Spacer(1, 6))
    cheat = [
        [
            Paragraph("<b>Step</b>", styles["WhiteTiny"]),
            Paragraph("<b>Login</b>", styles["WhiteTiny"]),
            Paragraph("<b>Tab / screen</b>", styles["WhiteTiny"]),
        ],
        [Paragraph("01", styles["Tiny"]), Paragraph("Admin", styles["Tiny"]), Paragraph("Programmes → Buyer sale consent", styles["Tiny"])],
        [Paragraph("02", styles["Tiny"]), Paragraph("Admin", styles["Tiny"]), Paragraph("Fees (optional) / speak 4.25% formula", styles["Tiny"])],
        [Paragraph("03", styles["Tiny"]), Paragraph("Supplier", styles["Tiny"]), Paragraph("Opt-in Inbox → confirm modal economics", styles["Tiny"])],
        [Paragraph("04", styles["Tiny"]), Paragraph("Supplier", styles["Tiny"]), Paragraph("Activity → API / org audit", styles["Tiny"])],
        [Paragraph("05", styles["Tiny"]), Paragraph("Supplier", styles["Tiny"]), Paragraph("Payments → categories", styles["Tiny"])],
        [Paragraph("06", styles["Tiny"]), Paragraph("SPV", styles["Tiny"]), Paragraph("Offers → Available → make offer", styles["Tiny"])],
        [Paragraph("07", styles["Tiny"]), Paragraph("Supplier", styles["Tiny"]), Paragraph("Accept offer + OTP", styles["Tiny"])],
        [Paragraph("08", styles["Tiny"]), Paragraph("Buyer", styles["Tiny"]), Paragraph("Consent (or skip if programme Skipped)", styles["Tiny"])],
        [Paragraph("09", styles["Tiny"]), Paragraph("SPV", styles["Tiny"]), Paragraph("PSP settlement + Complete purchase on IOU", styles["Tiny"])],
        [Paragraph("10", styles["Tiny"]), Paragraph("SPV", styles["Tiny"]), Paragraph("IOU Registry detail → schedule / docs / receipts", styles["Tiny"])],
        [Paragraph("11", styles["Tiny"]), Paragraph("Any", styles["Tiny"]), Paragraph("Profile → Signatories specimen", styles["Tiny"])],
        [Paragraph("12", styles["Tiny"]), Paragraph("Admin", styles["Tiny"]), Paragraph("Integrations → webhook deliveries / retry", styles["Tiny"])],
        [Paragraph("13", styles["Tiny"]), Paragraph("Admin", styles["Tiny"]), Paragraph("Activity logs / Workflow (optional)", styles["Tiny"])],
        [Paragraph("14", styles["Tiny"]), Paragraph("—", styles["Tiny"]), Paragraph("Wrap + open items for Sule", styles["Tiny"])],
    ]
    ct = Table(cheat, colWidths=[14 * mm, 22 * mm, 134 * mm])
    ct.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), TEAL),
                ("BACKGROUND", (0, 1), (-1, -1), LIGHT),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [LIGHT, white]),
                ("GRID", (0, 0), (-1, -1), 0.35, SOFT),
                ("LEFTPADDING", (0, 0), (-1, -1), 4),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )
    story.append(ct)

    story.append(Spacer(1, 8))
    story.append(
        Paragraph(
            "Source docs: MEETING_READINESS_SULE.md · AFYAX_FOLLOW_UP_FINDINGS_RESPONSE.md · "
            "PRICING_DISCOUNT.md · ALFRED_BUILD_CHECKLIST.md · DEMO_ACCOUNTS.md. "
            "Local portal currently on :5174. Keep this PDF private — hand Sule the Partner API / Meeting Readiness exports instead.",
            styles["Tiny"],
        )
    )

    doc = SimpleDocTemplate(
        str(OUT),
        pagesize=A4,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=12 * mm,
        bottomMargin=14 * mm,
        title="Alfred Personal Walkthrough Cue Cards",
        author="Alfred / IOUX",
    )
    doc.build(story, onFirstPage=add_footer, onLaterPages=add_footer)
    print(f"Wrote {OUT}")


if __name__ == "__main__":
    build()
