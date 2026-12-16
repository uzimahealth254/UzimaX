"""Point-by-point confirmation of the Nov 6 Platform Review report for David Sule."""
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

OUT = Path("docs/exports/IOUX-Platform-Review-Confirmation-Sule.pdf")
FOREST = colors.HexColor("#0E1F1A")
GOLD = colors.HexColor("#8B7355")
CREAM = colors.HexColor("#F7F4EF")
SOFT = colors.HexColor("#E8F0EA")
DONE = colors.HexColor("#E6F4EA")
PARTIAL = colors.HexColor("#FFF4E5")
WARN = colors.HexColor("#FCE8E6")
LINE = colors.HexColor("#C9D4CC")
MUTED = colors.HexColor("#5A6B7D")

# status, priority, title, what_done, where, demo_step, still_needed, classification
ITEMS = [
    (
        "Implemented",
        "CRITICAL",
        "4.1 API supplier opt-in + configurable buyer verification",
        "Authenticated partner opt-in exists. Programme flag requireBuyerSaleConsent (default true) can waive negotiated buyer OTP when AfyaX already holds commitment. Buyer verification inbox still available when required.",
        "POST /external/opt-ins · Admin → Programmes · Buyer → Verification",
        "1) Partner POST opt-in  2) Show programme Buyer sale consent toggle  3) Supplier Organisation activity shows opt_in.api",
        "Confirm which programmes skip portal buyer steps when AfyaX already verified.",
        "Contractual deliverable — complete",
    ),
    (
        "Partially implemented",
        "CRITICAL",
        "4.2 Wallet balances, ledger entries and transaction simulation",
        "Buyer / supplier / SPV Ledger pages show balances and transactions. Simulated deposit/withdraw available when ENABLE_SIMULATED_WALLET is on. SimplyPay link + transfer path wired for real settlement.",
        "Portal → Ledger · Admin → Integrations · server/services/simplyPay.ts",
        "Open Ledger → show balance + txs → (optional) simulate deposit; then show Integrations settlement mode",
        "Funded SMPLY wallet + keys for non-simulated money path.",
        "Phase 1 simulation done; live funds = joint / Sule keys",
    ),
    (
        "Partially implemented",
        "HIGH",
        "4.3 Bank standing-order workflow",
        "Manual / simulated standing-order module: create, attach bank + reference to IOU, update status, audit. Live bank rails remain out of scope.",
        "Buyer → Standing orders · GET/POST /standing-orders · IOU detail shows bankStandingOrderRef",
        "Buyer creates standing order against an IOU → show ref on SPV IOU detail",
        "Agree how AfyaX bank refs map into recorded orders; bank executes outside IOUX.",
        "In-scope simulated workflow complete; bank connectivity excluded",
    ),
    (
        "Partially implemented",
        "HIGH",
        "4.4 Payment processor readiness + escrow model",
        "Architecture documented in product: IOUX records legs; cash via PSP. Nav relabelled PSP settlement. SimplyPay disbursement on complete-purchase when configured; fail-closed modes; webhooks inbound/outbound.",
        "SPV → PSP settlement · Admin → Integrations · Complete purchase on IOU detail",
        "Show PSP settlement copy → Complete purchase → Integrations webhook deliveries",
        "SMPLY keys, sandbox E2E, AfyaX lifecycle webhook URLs (purchase URL already set).",
        "Integration-ready; production money needs Sule keys + joint retest",
    ),
    (
        "Implemented",
        "CRITICAL",
        "4.5 Fees, commissions and automated fee splitting",
        "Admin fee rules; quote shows fee share; ledger posts commission_fee; supplier net = purchase − supplier fee share (default 50/50 of total fees).",
        "Admin → Fees · docs/PRICING_DISCOUNT.md · supplier opt-in quote modal",
        "Configure or show fee rule → supplier confirm modal with fee share + net",
        "Commercial confirmation if split should differ from 50/50 default.",
        "Contractual deliverable — complete",
    ),
    (
        "Implemented",
        "HIGH",
        "4.6 Purchase notes, payment receipts and document delivery",
        "Purchase note on sale; disbursement receipt on SPV release; repayment receipt on buyer payment. Downloadable from IOU Documents strip; emails where notification path configured.",
        "IOU detail → Documents · InstrumentFacts DocumentLinks · PDF services",
        "Complete purchase → open purchase note + disbursement receipt from Documents",
        "Optional visual polish only (non-blocking).",
        "Contractual deliverable — complete",
    ),
    (
        "Implemented",
        "MEDIUM",
        "4.7 Digital signatures and signatory identity",
        "Clear split: OTP = authenticated approval; profile specimen = stamp on PDFs only (not presented as qualified e-sign). Signatory setup + authority fields.",
        "Profile → Signatories · OTP on consent actions · PDF stamp",
        "Upload/draw specimen → generate purchase note showing stamp + signatory name",
        "Legal sign-off on e-sign standard if required beyond specimen + OTP.",
        "Implemented with correct legal framing",
    ),
    (
        "Partially implemented",
        "HIGH",
        "4.8 Invoice dematerialisation, viewing and printing",
        "Registry PDF (inline) with registry id, parties, amounts, terms. IOU detail + buyer register. Line items / schedule shown in portal where submitted.",
        "Download registered invoice · Buyer → Invoice register · SPV IOU detail",
        "Open invoice → Download registered invoice → print from browser PDF viewer",
        "Agree if a richer print layout beyond current registry PDF is required.",
        "Core dematerialisation done; layout polish optional",
    ),
    (
        "Implemented",
        "HIGH",
        "4.9 Installment schedule visibility in IOU records",
        "API accepts installmentSchedule / installments; persisted; shown on IOU detail and Buyer Payments; payment updates refresh paid/outstanding.",
        "IOU detail Installments · Buyer → Payments → Instalments · partner invoice APIs",
        "Open IOU with schedule → show sequence, due dates, amounts, paid status",
        "None for demo.",
        "Contractual deliverable — complete",
    ),
    (
        "Partially implemented",
        "HIGH",
        "4.10 Complete API documentation and developer access",
        "Partner handbook + AfyaX-for-Sule PDF/HTML, OpenAPI yaml, authenticated in-app Docs (/docs). Opt-in, offers, payment-update, webhooks covered.",
        "docs/exports/AFYAX-API-For-Sule.pdf · docs/IOUX_PARTNER_API_HANDBOOK.md · /docs",
        "Open Sule API PDF + show Docs portal chapter list",
        "Confirm docs.ioux.africa production host access if required for independent engineers.",
        "Docs complete for AfyaX; public hosting/DNS confirmation pending",
    ),
    (
        "Implemented",
        "HIGH",
        "4.11 Activity logs, audit trails and system logs",
        "Admin Activity logs; org-scoped Activity for buyer/supplier/SPV; partner API actions tagged to supplier org; failed webhooks write webhook.delivery_failed.",
        "Admin → Activity logs · Organisation → Activity · Integrations deliveries",
        "POST /external/opt-ins → supplier Activity shows opt_in.api; show failed delivery audit if any",
        "None for demo.",
        "Contractual deliverable — complete",
    ),
    (
        "Implemented",
        "HIGH",
        "4.12 Payment and escrow reporting, filters and exports",
        "Payments history filters (date/kind/method) + CSV; PSP settlement CSV; Admin Reconciliation date range + CSV; simulated vs PSP-backed rows distinguishable by method/provider.",
        "Payments · PSP settlement · Admin → Reconciliation",
        "Filter disbursements → Export CSV; show reconciliation totals",
        "Joint reconcile sample vs AfyaX order module after webhook lands.",
        "Operational reporting complete for Phase 1",
    ),
    (
        "Implemented",
        "HIGH",
        "4.13 Analytics and operational dashboards",
        "Admin Analytics with volume/pipeline metrics and date filters. Role dashboards show IOUs, payments, outstanding context with tenant segregation.",
        "Admin → Analytics · role home dashboards",
        "Admin Analytics → pick date range → show volume/pipeline",
        "Confirm any extra KPIs AfyaX needs beyond current aggregates.",
        "Phase 2 analytics baseline delivered",
    ),
    (
        "Implemented",
        "HIGH",
        "4.14 Password reset and user contact information",
        "Forgot / reset password via email OTP. Profile captures phone, country code, SMS opt-in; PATCH /me/contact.",
        "/login → Forgot password · Profile contact fields",
        "Show forgot-password flow; Profile → save phone + SMS preference",
        "Production email/SMS provider proof (demo OTP is local/dev).",
        "Implemented; live channel proof = joint",
    ),
    (
        "Implemented",
        "MEDIUM",
        "4.15 SPV user invitation and approval workflow",
        "SPV Team access request → Admin Access queue approve/reject with reason → time-limited invite → Accept invite password setup.",
        "SPV → Team · Admin → Access · /accept-invite",
        "SPV submit access request → Admin approve → accept invite link",
        "None unless extra KYC docs required on every request.",
        "Enhancement delivered",
    ),
    (
        "Implemented",
        "HIGH",
        "4.16 IOU discount configuration and transparency",
        "4.25% on ~21d tenor = formula 4% + (tenor/30)×0.35, clamped to programme band — not a hard-coded commercial rate. SPV negotiated offer overrides formula. Modal shows face, discount %, amount, fees, net, tenor.",
        "docs/PRICING_DISCOUNT.md · Admin → Programmes bands · Supplier opt-in modal · docs/exports/IOUX-Terms-and-Calculations.pdf",
        "Show formula → programme band → supplier modal breakdown → optional SPV offer override",
        "Commercial owner for programme band values.",
        "Clarification + UI transparency complete",
    ),
    (
        "Implemented",
        "HIGH",
        "4.17 Project registration and API credential issuance",
        "Admin Projects module: invite technical contact → single-use claim link → key shown once. Rotation/revocation, scopes, audit. Secrets never in email body.",
        "Admin → Projects · /claim-key · credential-invites APIs",
        "Admin create project invite → open claim link once → show key view-once",
        "None for demo.",
        "Security requirement delivered",
    ),
    (
        "Partially implemented",
        "HIGH",
        "4.18 Configurable OTP authentication policy",
        "Platform login OTP toggle (Admin Access). Sensitive actions (opt-in, sale consent, signatory) retain step-up OTP even when login OTP is off.",
        "Admin → Access → Login OTP · action OTPs in opt-in/consent",
        "Toggle login OTP off → still require OTP on supplier opt-in confirm",
        "Business policy matrix (SMS vs email; partner-collected OTP) + production OTP proof.",
        "Enhancement largely done; policy matrix = business decision",
    ),
    (
        "Implemented",
        "HIGH",
        "5.1 Role-based access control (RBAC)",
        "Role authorize + permission checks; Admin Permissions overrides; multi-tenant org segregation on APIs and portal routes.",
        "Admin → Permissions · server authorize/requirePermission · ProtectedRoute",
        "Show permission matrix / override; attempt cross-org access fails",
        "Extra custom roles only if AfyaX needs beyond catalog.",
        "Phase 2 hardening baseline delivered",
    ),
    (
        "Implemented",
        "P1 UI",
        "6.1 Buyer portal – Invoice Register",
        "Register remains readable with responsive detail drawer; key columns + lifecycle status; PDF download; filters preserved.",
        "Buyer → Invoice register",
        "Open register → select row → drawer without clipping table",
        "None.",
        "UI correction complete",
    ),
    (
        "Implemented",
        "P1 UI",
        "6.2 Supplier portal – Opt-in / Sell modal",
        "Structured summary: face value, discount rate, discount amount, fee share, net proceeds, currency, tenor, due date. Copy clarifies confirmation = opt-in/sale instruction, not cash movement.",
        "Supplier → Opt-in inbox → Confirm modal",
        "Open confirm modal → walk face → discount → fees → net before Confirm",
        "None.",
        "UI correction complete",
    ),
]


def styles():
    base = getSampleStyleSheet()
    return {
        "brand": ParagraphStyle(
            "brand", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=10, textColor=GOLD, alignment=TA_CENTER, spaceAfter=4,
        ),
        "title": ParagraphStyle(
            "title", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=18, textColor=FOREST, alignment=TA_CENTER, leading=22, spaceAfter=6,
        ),
        "sub": ParagraphStyle(
            "sub", parent=base["Normal"], fontName="Helvetica",
            fontSize=10, textColor=FOREST, alignment=TA_CENTER, leading=13, spaceAfter=8,
        ),
        "h1": ParagraphStyle(
            "h1", parent=base["Heading1"], fontName="Helvetica-Bold",
            fontSize=13, textColor=FOREST, spaceBefore=2, spaceAfter=6, leading=16,
        ),
        "h2": ParagraphStyle(
            "h2", parent=base["Heading2"], fontName="Helvetica-Bold",
            fontSize=10.5, textColor=FOREST, spaceBefore=8, spaceAfter=4, leading=13,
        ),
        "body": ParagraphStyle(
            "body", parent=base["Normal"], fontName="Helvetica",
            fontSize=9, textColor=FOREST, leading=12, alignment=TA_JUSTIFY, spaceAfter=4,
        ),
        "small": ParagraphStyle(
            "small", parent=base["Normal"], fontName="Helvetica",
            fontSize=8, textColor=MUTED, leading=10.5, spaceAfter=2,
        ),
        "cell": ParagraphStyle(
            "cell", parent=base["Normal"], fontName="Helvetica",
            fontSize=7.6, textColor=FOREST, leading=10,
        ),
        "cell_b": ParagraphStyle(
            "cell_b", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=7.6, textColor=FOREST, leading=10,
        ),
        "tip": ParagraphStyle(
            "tip", parent=base["Normal"], fontName="Helvetica",
            fontSize=8.5, textColor=FOREST, leading=11,
        ),
        "item_title": ParagraphStyle(
            "item_title", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=9.5, textColor=FOREST, leading=12, spaceAfter=2,
        ),
        "meta": ParagraphStyle(
            "meta", parent=base["Normal"], fontName="Helvetica-Bold",
            fontSize=8, textColor=FOREST, leading=10,
        ),
    }


def callout(text, bg, s):
    t = Table([[Paragraph(text, s["tip"])]], colWidths=[175 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), bg),
        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
        ("RIGHTPADDING", (0, 0), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def status_bg(status: str):
    if status == "Implemented":
        return DONE
    if status.startswith("Partially"):
        return PARTIAL
    return WARN


def summary_table(s):
    counts = {"Implemented": 0, "Partially implemented": 0, "Other": 0}
    for st, *_ in ITEMS:
        if st == "Implemented":
            counts["Implemented"] += 1
        elif st.startswith("Partially"):
            counts["Partially implemented"] += 1
        else:
            counts["Other"] += 1
    rows = [
        [Paragraph("Status", s["cell_b"]), Paragraph("Count", s["cell_b"]), Paragraph("Meaning for walkthrough", s["cell_b"])],
        [
            Paragraph("Implemented", s["cell"]),
            Paragraph(str(counts["Implemented"]), s["cell"]),
            Paragraph("Ready to demonstrate end-to-end in portal / API", s["cell"]),
        ],
        [
            Paragraph("Partially implemented", s["cell"]),
            Paragraph(str(counts["Partially implemented"]), s["cell"]),
            Paragraph("Core built; live money, bank rails, or hosting/policy left for joint / Sule", s["cell"]),
        ],
    ]
    t = Table(rows, colWidths=[40 * mm, 18 * mm, 117 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), SOFT),
        ("BACKGROUND", (0, 1), (-1, 1), DONE),
        ("BACKGROUND", (0, 2), (-1, 2), PARTIAL),
        ("GRID", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    return t


def item_block(item, s):
    status, priority, title, what, where, demo, needed, classification = item
    header = Table(
        [[
            Paragraph(f"<b>{status}</b>", s["meta"]),
            Paragraph(f"Priority: {priority}", s["meta"]),
            Paragraph(classification, s["small"]),
        ]],
        colWidths=[48 * mm, 42 * mm, 85 * mm],
    )
    header.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), status_bg(status)),
        ("BOX", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    body = [
        Paragraph(title, s["item_title"]),
        header,
        Spacer(1, 3),
        Paragraph(f"<b>What is done:</b> {what}", s["body"]),
        Paragraph(f"<b>Where:</b> {where}", s["small"]),
        Paragraph(f"<b>Confirmation step:</b> {demo}", s["body"]),
        Paragraph(f"<b>Still needed (Sule / joint):</b> {needed}", s["small"]),
        Spacer(1, 6),
    ]
    return KeepTogether(body)


def build():
    s = styles()
    story = []
    story.append(Paragraph("UZIMA EXCHANGE  ·  IOUX  ·  CONFIDENTIAL", s["brand"]))
    story.append(Paragraph("Platform Review — Point-by-Point Confirmation", s["title"]))
    story.append(Paragraph(
        "Response to: IOUX Platform Review &amp; Development Feedback Report (6 Nov 2026)<br/>"
        "Prepared for David Sule / AfyaX  ·  Updated 15 Dec 2026",
        s["sub"],
    ))
    story.append(callout(
        "<b>How to use this document in the call:</b> Walk items in order. For each: (1) read status, "
        "(2) open the portal/API location, (3) run the confirmation step, (4) note any Sule-side dependency. "
        "Status categories match Section 8 of the review report.",
        CREAM,
        s,
    ))
    story.append(Spacer(1, 8))
    story.append(Paragraph("1. Summary scoreboard", s["h1"]))
    story.append(summary_table(s))
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        f"Total items covered: <b>{len(ITEMS)}</b> (sections 4.1–4.18, 5.1, 6.1–6.2). "
        "No item remains “Not implemented – in scope” without a delivered path; remaining gaps are "
        "joint/live dependencies or optional polish.",
        s["body"],
    ))
    story.append(Spacer(1, 4))
    story.append(callout(
        "<b>Still blocked on Sule / joint (not code):</b> (1) Funded SMPLY wallet + keys · "
        "(2) AfyaX lifecycle webhook URLs so iou.payment_updated / settled land · "
        "(3) Outbound purchase webhook key/signature confirm · "
        "(4) Live OTP email/SMS proof on production · "
        "(5) Reproduce any SPV offer submit error with IOU id + API code.",
        PARTIAL,
        s,
    ))

    story.append(PageBreak())
    story.append(Paragraph("2. Step-by-step confirmation (each review item)", s["h1"]))
    story.append(Paragraph(
        "Green = Implemented. Amber = Partially implemented (demo the built part; flag the joint dependency).",
        s["small"],
    ))
    story.append(Spacer(1, 4))
    for item in ITEMS:
        story.append(item_block(item, s))

    story.append(PageBreak())
    story.append(Paragraph("3. Suggested live walkthrough order (≈25 min)", s["h1"]))
    steps = [
        ("P0 consent &amp; pricing", "4.1 → 4.16 → 6.2", "Programme consent toggle → discount formula → supplier confirm modal"),
        ("P0 fees &amp; settlement framing", "4.5 → 4.4", "Fees page → PSP settlement page copy → Complete purchase"),
        ("P0 documents", "4.6 → 4.7 → 4.9", "Purchase note + receipt → specimen stamp → installment table"),
        ("P1 ops &amp; audit", "4.11 → 4.12 → 4.3", "Org activity after API opt-in → Payments CSV → standing order ref"),
        ("P1 access &amp; docs", "4.14 → 4.17 → 4.10 → 4.18", "Password reset · claim API key · handbook · login OTP toggle"),
        ("P2 / UI", "5.1 → 6.1 → 4.13 → 4.15", "Permissions · buyer register drawer · analytics · SPV invite"),
        ("Close", "Joint blockers", "List SMPLY keys / lifecycle URLs / live OTP as Sule actions"),
    ]
    data = [[Paragraph(h, s["cell_b"]) for h in ["Block", "Items", "Do this"]]]
    for a, b, c in steps:
        data.append([Paragraph(a, s["cell"]), Paragraph(b, s["cell"]), Paragraph(c, s["cell"])])
    t = Table(data, colWidths=[42 * mm, 38 * mm, 95 * mm], repeatRows=1)
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), SOFT),
        ("GRID", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, CREAM]),
    ]))
    story.append(t)
    story.append(Spacer(1, 10))
    story.append(Paragraph("4. Acceptance ask", s["h1"]))
    story.append(Paragraph(
        "Please confirm whether each <b>Implemented</b> item is accepted as closed for Phase 1, "
        "and whether each <b>Partially implemented</b> item is accepted as complete pending the listed "
        "Sule/joint dependency (not further IOUX feature work). Mark any item that should be reclassified "
        "as a formal change request.",
        s["body"],
    ))
    story.append(Spacer(1, 6))
    story.append(callout(
        "Companion sheets: docs/exports/IOUX-Terms-and-Calculations.pdf · "
        "docs/exports/AFYAX-API-For-Sule.pdf · docs/MEETING_READINESS_SULE.md · docs/PRICING_DISCOUNT.md",
        CREAM,
        s,
    ))
    story.append(Spacer(1, 10))
    story.append(Paragraph(
        "Uzima Exchange Limited  ·  IOUX development response  ·  15 December 2026",
        s["small"],
    ))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    doc = SimpleDocTemplate(
        str(OUT),
        pagesize=A4,
        leftMargin=14 * mm,
        rightMargin=14 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
        title="IOUX Platform Review — Confirmation for Sule",
        author="Uzima Exchange Limited",
    )
    doc.build(story)
    print(f"Wrote {OUT.resolve()}")


if __name__ == "__main__":
    build()
