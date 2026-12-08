/**
 * IOU Exchange transactional email templates — formal institutional brand
 * Brand: forest #0E1F1A · lime #D3F36B · mist #F4FBE3 · slate #5A6B7D
 * Logo mark: inline SVG (email-safe). Live links use PORTAL_URL / SITE_URL.
 */

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
  /** WS-07 — template key for email_send_log */
  template?: string;
  relatedType?: string;
  relatedId?: string;
}

const SITE_URL = () => process.env.SITE_URL || process.env.MARKETING_URL || 'https://www.ioux.africa';
export const PORTAL_URL = () => {
  if (process.env.PORTAL_URL) return process.env.PORTAL_URL;
  if (process.env.VITE_APP_URL) return process.env.VITE_APP_URL;
  if (process.env.NODE_ENV === 'production') return 'https://app.ioux.africa';
  return 'http://localhost:5173';
};
const SUPPORT = () => process.env.SUPPORT_EMAIL || 'hello@ioux.africa';

/** Inline mark — works without hosted assets */
const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40" fill="none" role="img" aria-label="IOU Exchange">
  <rect width="40" height="40" rx="10" fill="#0E1F1A"/>
  <path d="M11 10.5v11.2c0 5.05 3.7 8.8 9 8.8s9-3.75 9-8.8V10.5" stroke="#F3FAF5" stroke-width="3.25" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="29.5" cy="11" r="3.4" fill="#D3F36B"/>
</svg>`;

function esc(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/h1>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cta(label: string, href: string): string {
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px">
      <tr>
        <td style="border-radius:4px;background:#0E1F1A">
          <a href="${esc(href)}" style="display:inline-block;padding:13px 22px;font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:700;color:#D3F36B;text-decoration:none;letter-spacing:0.03em">
            ${esc(label)}
          </a>
        </td>
      </tr>
    </table>`;
}

function metaRow(label: string, value: string): string {
  return `
    <tr>
      <td style="padding:10px 0;border-bottom:1px solid #E8EEE9;font-size:12px;color:#5A6B7D;width:38%;vertical-align:top;font-family:system-ui,-apple-system,Segoe UI,sans-serif">${esc(label)}</td>
      <td style="padding:10px 0;border-bottom:1px solid #E8EEE9;font-size:13px;color:#0E1F1A;font-weight:600;font-family:ui-monospace,Consolas,monospace;word-break:break-all">${esc(value)}</td>
    </tr>`;
}

function wrapTemplate(opts: {
  preheader: string;
  eyebrow?: string;
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
}): string {
  const portal = PORTAL_URL();
  const site = SITE_URL();
  const year = new Date().getFullYear();
  const ctaBlock = opts.ctaLabel && opts.ctaHref ? cta(opts.ctaLabel, opts.ctaHref) : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <meta name="color-scheme" content="light"/>
  <meta name="supported-color-schemes" content="light"/>
  <title>${esc(opts.title)} · IOU Exchange</title>
  <!--[if mso]><style>body,table,td{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body style="margin:0;padding:0;background:#E6EDE8;color:#0E1F1A">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px">${esc(opts.preheader)}${'&nbsp;'.repeat(40)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E6EDE8;padding:36px 12px">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:6px;overflow:hidden;border:1px solid #C9D5CE">
          <tr>
            <td style="background:#0E1F1A;padding:24px 28px 20px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;width:48px">${MARK_SVG}</td>
                  <td style="vertical-align:middle;padding-left:14px">
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:700;color:#F3FAF5;letter-spacing:0.01em">IOU Exchange</div>
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#A8C4B4;margin-top:4px;letter-spacing:0.12em;text-transform:uppercase">Trade Receivables Securitisation Management</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr><td style="height:3px;background:#D3F36B;font-size:0;line-height:0">&nbsp;</td></tr>
          <tr>
            <td style="padding:32px 28px 8px;background:#ffffff">
              ${opts.eyebrow ? `<div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#5A6B7D;margin-bottom:12px">${esc(opts.eyebrow)}</div>` : ''}
              <h1 style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;font-weight:700;color:#0E1F1A;letter-spacing:-0.01em">${esc(opts.title)}</h1>
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.65;color:#1A3A2E">
                ${opts.bodyHtml}
              </div>
              ${ctaBlock}
            </td>
          </tr>
          <tr>
            <td style="padding:12px 28px 24px">
              <div style="background:#F4FBE3;border-left:3px solid #D3F36B;padding:14px 16px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.55;color:#3D4F5C">
                <strong style="color:#0E1F1A">Regulatory notice.</strong> IOU Exchange is a trade receivables securitisation management service. It records workflow, consent, assignment, and settlement visibility. Money movement and exchange listing are performed by licensed settlement partners — not by IOU Exchange.
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#F3F7F4;border-top:1px solid #D5E0D8;padding:22px 28px">
              <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#5A6B7D;line-height:1.6">
                <strong style="color:#0E1F1A">IOU Exchange</strong> · ioux.africa<br/>
                <a href="${esc(site)}" style="color:#0E1F1A;font-weight:600;text-decoration:none">${esc(site.replace(/^https?:\/\//, ''))}</a>
                &nbsp;·&nbsp;<a href="${esc(portal)}" style="color:#0E1F1A;font-weight:600;text-decoration:none">Secure portal</a>
                &nbsp;·&nbsp;<a href="mailto:${esc(SUPPORT())}" style="color:#0E1F1A;font-weight:600;text-decoration:none">${esc(SUPPORT())}</a>
              </div>
              <div style="margin-top:14px;font-family:Arial,Helvetica,sans-serif;font-size:10px;color:#8A9A8E;line-height:1.5">
                © ${year} IOU Exchange. This message is confidential and intended solely for the named recipient. If you received it in error, please delete it and notify ${esc(SUPPORT())}. Do not copy or distribute without authorisation.
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function detailsTable(rows: [string, string][]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#F7FAF6;border:1px solid #E8EEE9;border-radius:12px;padding:4px 16px">
    ${rows.map(([k, v]) => metaRow(k, v)).join('')}
  </table>`;
}

export const templates = {
  /** Auth */
  otp: (code: string, purpose = 'verification') => wrapTemplate({
    preheader: `Your IOU Exchange code is ${code}`,
    eyebrow: 'Security',
    title: 'Your verification code',
    bodyHtml: `
      <p style="margin:0 0 12px">Use this one-time code to complete <strong>${esc(purpose)}</strong>. It expires in <strong>10 minutes</strong>.</p>
      <div style="margin:22px 0;text-align:center;background:#0E1F1A;border-radius:14px;padding:22px 16px">
        <div style="font-family:ui-monospace,Consolas,monospace;font-size:34px;letter-spacing:0.35em;font-weight:800;color:#D3F36B;padding-left:0.35em">${esc(code)}</div>
      </div>
      <p style="margin:0;font-size:13px;color:#5A6B7D">If you did not request this, you can ignore this email. Do not share the code.</p>`,
  }),

  invite: (opts: { name?: string; role: string; orgName?: string; tempPassword: string; email: string }) => wrapTemplate({
    preheader: 'IOU Exchange account credentials — temporary password enclosed',
    eyebrow: 'Account access',
    title: opts.name ? `Access invitation for ${opts.name}` : 'Access invitation — IOU Exchange',
    bodyHtml: `
      <p style="margin:0 0 12px">An authorised administrator has provisioned your IOU Exchange account. Please sign in with the temporary credentials below and set a permanent password on first access.</p>
      ${detailsTable([
        ['Email', opts.email],
        ['Role', opts.role],
        ...(opts.orgName ? [['Organisation', opts.orgName] as [string, string]] : []),
        ['Temporary password', opts.tempPassword],
      ])}
      <p style="margin:0;font-size:13px;color:#5A6B7D">Treat this password as confidential. Change it immediately after your first successful sign-in.</p>`,
    ctaLabel: 'Open secure portal',
    ctaHref: `${PORTAL_URL()}/login`,
  }),

  passwordReset: (code: string) => wrapTemplate({
    preheader: `Password reset code: ${code}`,
    eyebrow: 'Account security',
    title: 'Reset your password',
    bodyHtml: `
      <p style="margin:0 0 12px">We received a request to reset your IOU Exchange password. Enter this code in the portal:</p>
      <div style="margin:22px 0;text-align:center;background:#0E1F1A;border-radius:14px;padding:22px 16px">
        <div style="font-family:ui-monospace,Consolas,monospace;font-size:34px;letter-spacing:0.35em;font-weight:800;color:#D3F36B;padding-left:0.35em">${esc(code)}</div>
      </div>
      <p style="margin:0;font-size:13px;color:#5A6B7D">Expires in 10 minutes. If you did not request a reset, ignore this message — your password stays unchanged.</p>`,
    ctaLabel: 'Open reset flow',
    ctaHref: `${PORTAL_URL()}/login`,
  }),

  passwordChanged: (name?: string) => wrapTemplate({
    preheader: 'Your IOU Exchange password was changed',
    eyebrow: 'Security notice',
    title: 'Password updated',
    bodyHtml: `
      <p style="margin:0 0 12px">${name ? `Hi ${esc(name)},` : 'Hello,'} your IOU Exchange password was changed successfully.</p>
      <p style="margin:0;font-size:13px;color:#5A6B7D">If this wasn’t you, contact ${esc(SUPPORT())} immediately and request a lock on the account.</p>`,
    ctaLabel: 'Sign in',
    ctaHref: `${PORTAL_URL()}/login`,
  }),

  /** Dual origination */
  optInRequest: (iouId: string, amount: string, buyerName?: string) => wrapTemplate({
    preheader: `Opt-in required for ${iouId}`,
    eyebrow: 'Supplier action',
    title: 'A buyer posted an IOU naming you',
    bodyHtml: `
      <p style="margin:0 0 12px">Review the economics and opt in to sell — or decline. This is Path A (buyer-posted).</p>
      ${detailsTable([
        ['IOU', iouId],
        ['Face value', amount],
        ...(buyerName ? [['Buyer', buyerName] as [string, string]] : []),
      ])}`,
    ctaLabel: 'Open Opt-in Inbox',
    ctaHref: `${PORTAL_URL()}/supplier/opt-in`,
  }),

  buyerVerificationRequest: (iouId: string, amount?: string, supplierName?: string) => wrapTemplate({
    preheader: `Verify invoice ${iouId}`,
    eyebrow: 'Buyer action',
    title: 'Supplier invoice awaiting verification',
    bodyHtml: `
      <p style="margin:0 0 12px">A supplier listed an invoice against your organisation. Verify or reject before sale. This is Path B (supplier-listed).</p>
      ${detailsTable([
        ['IOU', iouId],
        ...(amount ? [['Face value', amount] as [string, string]] : []),
        ...(supplierName ? [['Supplier', supplierName] as [string, string]] : []),
      ])}`,
    ctaLabel: 'Open Verification',
    ctaHref: `${PORTAL_URL()}/buyer/verification`,
  }),

  /** Offers & consent */
  offerReceived: (iouId: string, discount: string, purchasePrice: string) => wrapTemplate({
    preheader: `SPV offer on ${iouId}`,
    eyebrow: 'Supplier action',
    title: 'You received an SPV purchase offer',
    bodyHtml: `
      <p style="margin:0 0 12px">Review the discount and accept or decline in Offers.</p>
      ${detailsTable([
        ['IOU', iouId],
        ['Discount', discount],
        ['Purchase price', purchasePrice],
      ])}`,
    ctaLabel: 'Review offer',
    ctaHref: `${PORTAL_URL()}/supplier/invoices`,
  }),

  offerAccepted: (iouId: string) => wrapTemplate({
    preheader: `Offer accepted — ${iouId}`,
    eyebrow: 'SPV update',
    title: 'Supplier accepted your offer',
    bodyHtml: `
      <p style="margin:0 0 12px">Offer acceptance recorded for <strong>${esc(iouId)}</strong>. Request buyer consent if required, then manage the receivable under Sales.</p>`,
    ctaLabel: 'Open Sales',
    ctaHref: `${PORTAL_URL()}/spv/assignments`,
  }),

  offerDeclined: (iouId: string) => wrapTemplate({
    preheader: `Offer declined — ${iouId}`,
    eyebrow: 'SPV update',
    title: 'Supplier declined your offer',
    bodyHtml: `<p style="margin:0">The purchase offer for <strong>${esc(iouId)}</strong> was declined. You can make a new offer from the IOU registry.</p>`,
    ctaLabel: 'IOU Registry',
    ctaHref: `${PORTAL_URL()}/spv/registry`,
  }),

  consentRequired: (iouId: string, amount?: string) => wrapTemplate({
    preheader: `Consent required for ${iouId}`,
    eyebrow: 'Signatory action',
    title: 'Sale consent required',
    bodyHtml: `
      <p style="margin:0 0 12px">An authorised signatory must complete OTP-verified consent before this receivable can be sold.</p>
      ${detailsTable([
        ['IOU', iouId],
        ...(amount ? [['Amount', amount] as [string, string]] : []),
      ])}`,
    ctaLabel: 'Open Consent Inbox',
    ctaHref: `${PORTAL_URL()}/buyer/consent`,
  }),

  consentSigned: (iouId: string) => wrapTemplate({
    preheader: `Consent signed — ${iouId}`,
    eyebrow: 'Workflow',
    title: 'Sale consent recorded',
    bodyHtml: `<p style="margin:0">OTP-verified consent for <strong>${esc(iouId)}</strong> is on file. Sale can proceed.</p>`,
    ctaLabel: 'View portal',
    ctaHref: PORTAL_URL(),
  }),

  consentDeclined: (iouId: string, reason?: string) => wrapTemplate({
    preheader: `Consent declined — ${iouId}`,
    eyebrow: 'Workflow',
    title: 'Sale consent declined',
    bodyHtml: `
      <p style="margin:0 0 12px">The buyer declined consent for <strong>${esc(iouId)}</strong>.</p>
      ${reason ? detailsTable([['Reason', reason]]) : ''}`,
    ctaLabel: 'Open Sales',
    ctaHref: `${PORTAL_URL()}/spv/assignments`,
  }),

  purchaseNote: (opts: { iouId: string; face: string; net: string }) => wrapTemplate({
    preheader: `Purchase note ready — ${opts.iouId}`,
    eyebrow: 'Document',
    title: 'Purchase note is ready',
    bodyHtml: `
      <p style="margin:0 0 12px">A purchase note PDF has been filed on this receivable. Open Documents in the supplier portal to download or print it. IOU Exchange records the sale; it does not transfer the funds.</p>
      ${detailsTable([
        ['IOU', opts.iouId],
        ['Face value', opts.face],
        ['Indicative net proceeds', opts.net],
      ])}`,
    ctaLabel: 'Open documents',
    ctaHref: `${PORTAL_URL()}/supplier/documents`,
  }),

  paymentReceipt: (opts: { iouId: string; paid: string; outstanding: string }) => wrapTemplate({
    preheader: `Payment receipt — ${opts.iouId}`,
    eyebrow: 'Document',
    title: 'Payment receipt is ready',
    bodyHtml: `
      <p style="margin:0 0 12px">A receipt PDF has been filed for this repayment record. Download it from Documents in the buyer portal.</p>
      ${detailsTable([
        ['IOU', opts.iouId],
        ['Amount recorded', opts.paid],
        ['Outstanding', opts.outstanding],
      ])}`,
    ctaLabel: 'Open documents',
    ctaHref: `${PORTAL_URL()}/buyer/documents`,
  }),

  assignmentCreated: (iouId: string, trigger?: string) => wrapTemplate({
    preheader: `Sold to SPV — ${iouId}`,
    eyebrow: 'Sale',
    title: 'Receivable sold to SPV',
    bodyHtml: `
      <p style="margin:0 0 12px">Ownership of this receivable is now recorded against the SPV in IOU Exchange.</p>
      ${detailsTable([
        ['IOU', iouId],
        ...(trigger ? [['Trigger', trigger] as [string, string]] : []),
      ])}`,
    ctaLabel: 'View sale',
    ctaHref: `${PORTAL_URL()}/spv/assignments`,
  }),

  /** Settlement-adjacent (honest copy) */
  escrowDisbursedRecorded: (iouId: string, amount: string) => wrapTemplate({
    preheader: `Escrow leg recorded — ${iouId}`,
    eyebrow: 'Escrow (simulated ledger)',
    title: 'Disbursement leg recorded',
    bodyHtml: `
      <p style="margin:0 0 12px"><strong>No funds moved through IOU Exchange.</strong> A disbursement leg was marked for workflow and reconciliation. Settlement is executed by your settlement partner.</p>
      ${detailsTable([
        ['IOU', iouId],
        ['Amount recorded', amount],
      ])}`,
    ctaLabel: 'Open Escrow',
    ctaHref: `${PORTAL_URL()}/spv/escrow`,
  }),

  escrowCollectionRecorded: (iouId: string, amount: string) => wrapTemplate({
    preheader: `Collection recorded — ${iouId}`,
    eyebrow: 'Escrow (simulated ledger)',
    title: 'Collection leg recorded',
    bodyHtml: `
      <p style="margin:0 0 12px"><strong>No funds moved through IOU Exchange.</strong> A collection leg was recorded for reconciliation.</p>
      ${detailsTable([
        ['IOU', iouId],
        ['Amount recorded', amount],
      ])}`,
    ctaLabel: 'Open Escrow',
    ctaHref: `${PORTAL_URL()}/spv/escrow`,
  }),

  paymentReceived: (amount: string, outstanding: string, iouId?: string) => wrapTemplate({
    preheader: `Payment update ${amount}`,
    eyebrow: 'AfyaX payment update',
    title: 'Payment update received',
    bodyHtml: `
      <p style="margin:0 0 12px">AfyaX reported a payment update. Outstanding balance below is as reported to IOU Exchange.</p>
      ${detailsTable([
        ...(iouId ? [['IOU', iouId] as [string, string]] : []),
        ['Amount paid', amount],
        ['Outstanding', outstanding],
      ])}`,
    ctaLabel: 'View payments',
    ctaHref: `${PORTAL_URL()}/buyer/payments`,
  }),

  /** Packaging / docs / admin */
  packageReady: (packageRef: string) => wrapTemplate({
    preheader: `Package ${packageRef} ready for submission`,
    eyebrow: 'Listing readiness',
    title: 'Package marked ready for submission',
    bodyHtml: `
      <p style="margin:0 0 12px">Internal readiness only — <strong>not</strong> an NSE listing confirmation. Exchange onboarding is performed externally.</p>
      ${detailsTable([['Package', packageRef]])}`,
    ctaLabel: 'Packaging & Listing',
    ctaHref: `${PORTAL_URL()}/spv/packaging`,
  }),

  documentReady: (docLabel: string) => wrapTemplate({
    preheader: `${docLabel} ready`,
    eyebrow: 'Documents',
    title: 'Document ready',
    bodyHtml: `<p style="margin:0">Your <strong>${esc(docLabel)}</strong> is available in the Documents area of the portal.</p>`,
    ctaLabel: 'Open documents',
    ctaHref: `${PORTAL_URL()}/buyer/documents`,
  }),

  apiKeyCreated: (prefix: string, orgName?: string) => wrapTemplate({
    preheader: 'New API key created',
    eyebrow: 'Developer',
    title: 'API key provisioned',
    bodyHtml: `
      <p style="margin:0 0 12px">A new API key was generated. The full key is shown only once in the portal — this email confirms the prefix only.</p>
      ${detailsTable([
        ['Key prefix', prefix],
        ...(orgName ? [['Organisation', orgName] as [string, string]] : []),
      ])}
      <p style="margin:0;font-size:13px;color:#5A6B7D">If you did not request this, revoke the key immediately under Profile → Developer.</p>`,
    ctaLabel: 'Manage API keys',
    ctaHref: `${PORTAL_URL()}/buyer/profile?tab=developer`,
  }),

  orgCreated: (orgName: string, orgType: string, partyId: string) => wrapTemplate({
    preheader: `Organisation registered: ${orgName}`,
    eyebrow: 'Admin',
    title: 'Organisation created',
    bodyHtml: `
      <p style="margin:0 0 12px">A new organisation was registered on IOU Exchange. Invite users next and complete KYC documents.</p>
      ${detailsTable([
        ['Name', orgName],
        ['Type', orgType],
        ['Party ID', partyId],
      ])}`,
    ctaLabel: 'Users & organisations',
    ctaHref: `${PORTAL_URL()}/admin/users`,
  }),

  kycStatusUpdated: (orgName: string, status: string) => wrapTemplate({
    preheader: `KYC ${status} — ${orgName}`,
    eyebrow: 'Compliance',
    title: 'Organisation KYC status updated',
    bodyHtml: `
      <p style="margin:0 0 12px">Admin marked KYC status for your organisation.</p>
      ${detailsTable([
        ['Organisation', orgName],
        ['Status', status],
      ])}`,
    ctaLabel: 'View profile',
    ctaHref: `${PORTAL_URL()}/buyer/profile`,
  }),

  programmeLimitBlocked: (programmeName: string, reason: string) => wrapTemplate({
    preheader: 'Programme limit blocked a transaction',
    eyebrow: 'Credit programme',
    title: 'Transaction blocked by programme limits',
    bodyHtml: `
      <p style="margin:0 0 12px">IOU Exchange hard-blocked an action that would exceed programme exposure or tenor rules.</p>
      ${detailsTable([
        ['Programme', programmeName],
        ['Reason', reason],
      ])}`,
    ctaLabel: 'View programmes',
    ctaHref: `${PORTAL_URL()}/admin/programs`,
  }),

  /** Generic notice with a custom call-to-action link (never put secrets in body). */
  action: (opts: { title: string; body: string; ctaLabel: string; ctaHref: string; eyebrow?: string }) => wrapTemplate({
    preheader: opts.title,
    eyebrow: opts.eyebrow || 'IOU Exchange',
    title: opts.title,
    bodyHtml: `<p style="margin:0;white-space:pre-wrap">${esc(opts.body)}</p>`,
    ctaLabel: opts.ctaLabel,
    ctaHref: opts.ctaHref,
  }),

  generic: (title: string, body: string) => wrapTemplate({
    preheader: title,
    eyebrow: 'IOU Exchange',
    title,
    bodyHtml: `<p style="margin:0;white-space:pre-wrap">${esc(body)}</p>`,
    ctaLabel: 'Open portal',
    ctaHref: PORTAL_URL(),
  }),

  optInDeclined: (iouId: string, reason?: string) => wrapTemplate({
    preheader: `Opt-in declined — ${iouId}`,
    eyebrow: 'Buyer update',
    title: 'Supplier declined to sell',
    bodyHtml: `
      <p style="margin:0 0 12px">The named supplier declined the opt-in / sell request for this IOU.</p>
      ${detailsTable([
        ['IOU', iouId],
        ...(reason ? [['Reason', reason] as [string, string]] : []),
      ])}`,
    ctaLabel: 'Invoice register',
    ctaHref: `${PORTAL_URL()}/buyer/register`,
  }),

  verificationRejected: (iouId: string, reason?: string) => wrapTemplate({
    preheader: `Verification rejected — ${iouId}`,
    eyebrow: 'Supplier update',
    title: 'Buyer rejected your invoice',
    bodyHtml: `
      <p style="margin:0 0 12px">The buyer rejected verification of your listed invoice. It will not be sold to the SPV.</p>
      ${detailsTable([
        ['IOU', iouId],
        ...(reason ? [['Reason', reason] as [string, string]] : []),
      ])}`,
    ctaLabel: 'My invoices',
    ctaHref: `${PORTAL_URL()}/supplier/invoices`,
  }),

  invoiceSettled: (iouId: string) => wrapTemplate({
    preheader: `Settled — ${iouId}`,
    eyebrow: 'Settlement recorded',
    title: 'Invoice marked settled',
    bodyHtml: `
      <p style="margin:0 0 12px">Outstanding balance reached zero (as reported by the settlement partner / AfyaX). IOU Exchange recorded settlement — it did not move the cash.</p>
      ${detailsTable([['IOU', iouId]])}`,
    ctaLabel: 'Open portal',
    ctaHref: PORTAL_URL(),
  }),
};

/** Canonical subjects — always include brand for inbox recognition */
export const emailSubjects = {
  otp: (purpose?: string) => `IOU Exchange — verification code${purpose ? ` (${purpose})` : ''}`,
  invite: () => 'IOU Exchange — account access invitation',
  passwordReset: () => 'IOU Exchange — password reset verification',
  passwordChanged: () => 'IOU Exchange — password changed confirmation',
  optIn: (iou: string) => `IOU Exchange — opt-in required: ${iou}`,
  optInDeclined: (iou: string) => `IOU Exchange — opt-in declined: ${iou}`,
  verification: (iou: string) => `IOU Exchange — verify invoice: ${iou}`,
  verificationRejected: (iou: string) => `IOU Exchange — verification rejected: ${iou}`,
  offerReceived: (iou: string) => `IOU Exchange — purchase offer: ${iou}`,
  offerAccepted: (iou: string) => `IOU Exchange — offer accepted: ${iou}`,
  offerDeclined: (iou: string) => `IOU Exchange — offer declined: ${iou}`,
  consentRequired: (iou: string) => `IOU Exchange — consent required: ${iou}`,
  consentSigned: (iou: string) => `IOU Exchange — consent signed: ${iou}`,
  consentDeclined: (iou: string) => `IOU Exchange — consent declined: ${iou}`,
  purchaseNote: (iou: string) => `IOU Exchange — purchase note: ${iou}`,
  paymentReceipt: (iou: string) => `IOU Exchange — payment receipt: ${iou}`,
  assignment: (iou: string) => `IOU Exchange — sold: ${iou}`,
  escrowDisburse: (iou: string) => `IOU Exchange — escrow disbursement recorded: ${iou}`,
  escrowCollect: (iou: string) => `IOU Exchange — escrow collection recorded: ${iou}`,
  payment: (iou?: string) => `IOU Exchange — payment update${iou ? `: ${iou}` : ''}`,
  settled: (iou: string) => `IOU Exchange — settled: ${iou}`,
  packageReady: (ref: string) => `IOU Exchange — package ready: ${ref}`,
  document: (label: string) => `IOU Exchange — document ready: ${label}`,
  apiKey: () => 'IOU Exchange — API key created',
  orgCreated: (name: string) => `IOU Exchange — organisation created: ${name}`,
  kyc: (name: string) => `IOU Exchange — KYC update: ${name}`,
  programmeBlock: () => 'IOU Exchange — programme limit blocked',
};

/** Smoke/E2E addresses that Resend rejects and that burn daily quota when attempted. */
function isNonDeliverableTestAddress(to: string): boolean {
  const host = String(to).split('@')[1]?.toLowerCase().trim() || '';
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.test')) {
    return true;
  }
  return ['example.com', 'example.org', 'example.net', 'example.edu', 'invalid', 'email.invalid']
    .some((d) => host === d || host.endsWith(`.${d}`));
}

export async function sendEmail(payload: EmailPayload): Promise<{ ok: boolean; mode: string; providerMessageId?: string; error?: string }> {
  const provider = process.env.EMAIL_PROVIDER || 'stub';
  const from = process.env.EMAIL_FROM || 'IOU Exchange <no-reply@ioux.africa>';
  const replyTo = payload.replyTo || process.env.SUPPORT_EMAIL || 'hello@ioux.africa';
  const text = payload.text || htmlToText(payload.html);
  const template = payload.template || 'generic';

  const logAttempt = async (opts: {
    status: 'sent' | 'failed' | 'stub';
    mode: string;
    providerMessageId?: string;
    error?: string;
  }) => {
    try {
      const { db } = await import('../db/client.js');
      const s = await import('../db/schema.js');
      await db.insert(s.emailSendLog).values({
        toEmail: payload.to,
        template,
        subject: payload.subject,
        status: opts.status,
        provider: opts.mode,
        providerMessageId: opts.providerMessageId || null,
        error: opts.error || null,
        relatedType: payload.relatedType || null,
        relatedId: payload.relatedId || null,
      });
    } catch (e) {
      console.warn('[email] send log failed', e);
    }
  };

  // Never hit a real provider for RFC example / local test domains (smoke matrix burned Resend quota on these).
  if (isNonDeliverableTestAddress(payload.to)) {
    console.info('[email:stub] non-deliverable test address', { to: payload.to, subject: payload.subject });
    await logAttempt({ status: 'stub', mode: 'stub-test-addr' });
    return { ok: true, mode: 'stub' };
  }

  if (provider === 'resend' && process.env.RESEND_API_KEY) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: payload.to,
          subject: payload.subject,
          html: payload.html,
          text,
          reply_to: replyTo,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        console.warn('[email] Resend error', errText);
        await logAttempt({ status: 'failed', mode: 'resend', error: errText.slice(0, 500) });
        return { ok: false, mode: 'resend', error: errText.slice(0, 200) };
      }
      const body = await res.json().catch(() => ({} as { id?: string }));
      await logAttempt({ status: 'sent', mode: 'resend', providerMessageId: body.id });
      return { ok: true, mode: 'resend', providerMessageId: body.id };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn('[email] Resend failed', e);
      await logAttempt({ status: 'failed', mode: 'resend', error: msg });
      return { ok: false, mode: 'resend', error: msg };
    }
  }

  if (provider === 'smtp' && process.env.SMTP_HOST) {
    try {
      const nodemailer = await import('nodemailer').catch(() => null);
      if (!nodemailer) {
        console.info('[email:smtp] nodemailer not installed — stubbing', payload.to, payload.subject);
        await logAttempt({ status: 'stub', mode: 'stub' });
        return { ok: true, mode: 'stub' };
      }
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: false,
        auth: process.env.SMTP_USER ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        } : undefined,
      });
      await transport.sendMail({
        from,
        to: payload.to,
        replyTo,
        subject: payload.subject,
        html: payload.html,
        text,
      });
      await logAttempt({ status: 'sent', mode: 'smtp' });
      return { ok: true, mode: 'smtp' };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn('[email] SMTP failed', e);
      await logAttempt({ status: 'failed', mode: 'smtp', error: msg });
      return { ok: false, mode: 'smtp', error: msg };
    }
  }

  console.info('[email:stub]', { to: payload.to, subject: payload.subject });
  await logAttempt({ status: 'stub', mode: 'stub' });
  return { ok: true, mode: 'stub' };
}
