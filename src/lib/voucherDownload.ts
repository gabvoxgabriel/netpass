import { formatDateTime } from '@/lib/format'
import type { RetrievedVoucherCredential } from '@/types'

export interface VoucherDownloadPayload {
  reference: string
  packageName: string
  dataAllowanceLabel: string
  validityLabel: string
  purchasedAt: string
  vouchers: RetrievedVoucherCredential[]
  usageSteps?: string[]
}

const DEFAULT_LOGIN_INSTRUCTIONS = [
  'Connect your device to the OAU INTECU campus Wi-Fi network.',
  'Open a browser to load the INTECU captive login portal.',
  'Enter the voucher Username and Password exactly as shown above.',
  'Tap Connect to start browsing.',
]

const FONT_SANS = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace'

function sanitizeReferenceForFilename(reference: string): string {
  const cleaned = reference
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
  return cleaned || 'Receipt'
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  try {
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    anchor.rel = 'noopener'
    anchor.style.display = 'none'
    document.body.appendChild(anchor)
    anchor.click()
    document.body.removeChild(anchor)
  } finally {
    // Release transient in-memory blob URL promptly so credentials are not retained in memory.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  baseFontSize: number,
  fontWeight: string,
  fontFamily: string,
  minFontSize = 14,
): void {
  let size = baseFontSize
  ctx.font = `${fontWeight} ${size}px ${fontFamily}`
  while (size > minFontSize && ctx.measureText(text).width > maxWidth) {
    size -= 1
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`
  }

  let renderText = text
  if (ctx.measureText(renderText).width > maxWidth) {
    while (renderText.length > 1 && ctx.measureText(`${renderText}...`).width > maxWidth) {
      renderText = renderText.slice(0, -1)
    }
    renderText = `${renderText}...`
  }

  ctx.fillText(renderText, x, y)
}

/**
 * Generates an in-memory plain-text NETPASS voucher receipt and triggers an instant
 * browser download (`NETPASS-Voucher-<ref>.txt`) for ultra-lightweight offline saving.
 * Never persists credentials to localStorage or service worker caches.
 */
export function downloadVoucherTxt(payload: VoucherDownloadPayload): void {
  if (payload.vouchers.length === 0) {
    throw new Error('No voucher credentials available to download.')
  }

  const safeRef = sanitizeReferenceForFilename(payload.reference)
  const purchasedDate = formatDateTime(payload.purchasedAt)
  const steps = payload.usageSteps?.length ? payload.usageSteps : DEFAULT_LOGIN_INSTRUCTIONS
  const qty = payload.vouchers.length

  const lines: string[] = [
    '====================================================',
    'NETPASS — OAU INTECU INTERNET VOUCHER RECEIPT',
    '====================================================',
    `Package:      ${payload.packageName}`,
    `Access Type:  ${payload.dataAllowanceLabel || 'Straight Access'}`,
    `Validity:     ${payload.validityLabel || 'Standard'}`,
    `Quantity:     ${qty} ${qty === 1 ? 'voucher' : 'vouchers'}`,
    `Purchased:    ${purchasedDate}`,
    `Reference:    ${payload.reference || 'N/A'}`,
    '----------------------------------------------------',
    'VOUCHER CREDENTIALS',
    '----------------------------------------------------',
  ]

  payload.vouchers.forEach((voucher, index) => {
    if (qty > 1) {
      lines.push(`[Voucher ${index + 1} of ${qty}]`)
    }
    lines.push(`  Username:   ${voucher.username}`)
    lines.push(`  Password:   ${voucher.password}`)
    if (index < qty - 1) {
      lines.push('')
    }
  })

  lines.push('----------------------------------------------------')
  lines.push('HOW TO CONNECT ON INTECU WI-FI')
  steps.forEach((step, idx) => {
    lines.push(`${idx + 1}. ${step}`)
  })
  lines.push('----------------------------------------------------')
  lines.push('Keep this file safe for offline access. Do not share')
  lines.push('unused voucher credentials publicly.')
  lines.push('====================================================')

  const blob = new Blob([`${lines.join('\n')}\n`], {
    type: 'text/plain;charset=utf-8',
  })
  triggerBlobDownload(blob, `NETPASS-Voucher-${safeRef}.txt`)
}

/**
 * Renders a crisp, high-resolution (2x DPI) NETPASS Voucher Card using an offscreen
 * HTML5 `<canvas>` and triggers an instant browser download (`NETPASS-Voucher-<ref>.png`).
 * Generated strictly in memory from the authenticated response — never stored in
 * localStorage or service worker caches.
 */
export async function downloadVoucherPng(payload: VoucherDownloadPayload): Promise<void> {
  if (payload.vouchers.length === 0) {
    throw new Error('No voucher credentials available to download.')
  }

  const safeRef = sanitizeReferenceForFilename(payload.reference)
  const purchasedDate = formatDateTime(payload.purchasedAt)
  const steps = (payload.usageSteps?.length ? payload.usageSteps : DEFAULT_LOGIN_INSTRUCTIONS).slice(
    0,
    4,
  )
  const qty = payload.vouchers.length

  // Logical dimensions (scaled 2x for crisp mobile/retina readability)
  const width = 960
  const paddingX = 44
  const contentWidth = width - paddingX * 2
  const headerHeight = 132
  const metaHeight = 138
  const voucherCardHeight = qty > 1 ? 156 : 148
  const voucherCardGap = 18
  const vouchersSectionTopPadding = 30
  const vouchersBlockHeight =
    vouchersSectionTopPadding + qty * voucherCardHeight + Math.max(0, qty - 1) * voucherCardGap
  const instructionsHeight = 178
  const footerHeight = 52
  const height = headerHeight + metaHeight + vouchersBlockHeight + instructionsHeight + footerHeight

  const dpr = 2
  const canvas = document.createElement('canvas')
  canvas.width = width * dpr
  canvas.height = height * dpr

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Your browser does not support image generation. Please use Download TXT instead.')
  }

  ctx.scale(dpr, dpr)
  ctx.textBaseline = 'top'

  // Card background
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(0, 0, width, height)

  // Outer card border frame
  drawRoundedRect(ctx, 16, 16, width - 32, height - 32, 20)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#E2E8F0'
  ctx.lineWidth = 2
  ctx.stroke()

  // Clip inner content to outer frame
  ctx.save()
  drawRoundedRect(ctx, 16, 16, width - 32, height - 32, 20)
  ctx.clip()

  // 1. NETPASS Navy Header
  ctx.fillStyle = '#0F1E3C'
  ctx.fillRect(16, 16, width - 32, headerHeight)

  // Subtle blue accent stripe along bottom of header
  ctx.fillStyle = '#2563EB'
  ctx.fillRect(16, 16 + headerHeight - 5, width - 32, 5)

  // Brand title & subtitle
  ctx.fillStyle = '#FFFFFF'
  ctx.font = `800 34px ${FONT_SANS}`
  ctx.fillText('NETPASS', paddingX, 46)

  ctx.fillStyle = '#BFDBFE'
  ctx.font = `500 15px ${FONT_SANS}`
  ctx.fillText('OAU INTECU Campus Internet Voucher Card', paddingX, 92)

  // Verified badge on top-right
  const badgeLabel = qty > 1 ? `VERIFIED • ${qty} VOUCHERS` : 'PAID • VERIFIED'
  ctx.font = `700 13px ${FONT_SANS}`
  const badgeTextWidth = ctx.measureText(badgeLabel).width
  const badgeWidth = badgeTextWidth + 32
  const badgeX = width - paddingX - badgeWidth
  const badgeY = 58
  drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, 34, 17)
  ctx.fillStyle = 'rgba(16, 185, 129, 0.18)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = '#A7F3D0'
  ctx.fillText(badgeLabel, badgeX + 16, badgeY + 10)

  // 2. Order Metadata Strip
  const metaY = 16 + headerHeight
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(16, metaY, width - 32, metaHeight)

  ctx.strokeStyle = '#E2E8F0'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(16, metaY + metaHeight)
  ctx.lineTo(width - 16, metaY + metaHeight)
  ctx.stroke()

  const colLeftX = paddingX
  const colRightX = paddingX + contentWidth * 0.54
  const leftMaxW = contentWidth * 0.5
  const rightMaxW = contentWidth * 0.46

  // Left: Package + Validity
  ctx.fillStyle = '#64748B'
  ctx.font = `600 12px ${FONT_SANS}`
  ctx.fillText('PACKAGE PLAN', colLeftX, metaY + 22)

  ctx.fillStyle = '#0F1E3C'
  drawFittedText(ctx, payload.packageName, colLeftX, metaY + 42, leftMaxW, 24, '700', FONT_SANS, 16)

  const validityLine = [payload.validityLabel, payload.dataAllowanceLabel || 'Straight Access']
    .filter(Boolean)
    .join('  •  ')
  ctx.fillStyle = '#2563EB'
  drawFittedText(ctx, validityLine, colLeftX, metaY + 78, leftMaxW, 15, '600', FONT_SANS, 12)

  ctx.fillStyle = '#475569'
  ctx.font = `500 13px ${FONT_SANS}`
  ctx.fillText(`Quantity: ${qty} ${qty === 1 ? 'voucher' : 'vouchers'}`, colLeftX, metaY + 104)

  // Right: Reference + Purchase Date
  ctx.fillStyle = '#64748B'
  ctx.font = `600 12px ${FONT_SANS}`
  ctx.fillText('TRANSACTION REFERENCE', colRightX, metaY + 22)

  ctx.fillStyle = '#0F1E3C'
  drawFittedText(
    ctx,
    payload.reference || 'N/A',
    colRightX,
    metaY + 42,
    rightMaxW,
    16,
    '700',
    FONT_MONO,
    11,
  )

  ctx.fillStyle = '#64748B'
  ctx.font = `600 12px ${FONT_SANS}`
  ctx.fillText('PURCHASE DATE', colRightX, metaY + 78)

  ctx.fillStyle = '#0F1E3C'
  drawFittedText(ctx, purchasedDate, colRightX, metaY + 98, rightMaxW, 15, '600', FONT_SANS, 12)

  // 3. Voucher Credential Cards
  let currentY = metaY + metaHeight + vouchersSectionTopPadding
  const innerCardPad = 24
  const fieldGap = 20
  const fieldWidth = (contentWidth - innerCardPad * 2 - fieldGap) / 2

  payload.vouchers.forEach((voucher, index) => {
    drawRoundedRect(ctx, paddingX, currentY, contentWidth, voucherCardHeight, 14)
    ctx.fillStyle = '#EFF6FF'
    ctx.fill()
    ctx.strokeStyle = '#BFDBFE'
    ctx.lineWidth = 1.5
    ctx.stroke()

    const cardHeaderText =
      qty > 1
        ? `VOUCHER ${index + 1} OF ${qty} — INTECU LOGIN CREDENTIALS`
        : 'INTECU PORTAL LOGIN CREDENTIALS'
    ctx.fillStyle = '#1E3A8A'
    ctx.font = `700 12px ${FONT_SANS}`
    ctx.fillText(cardHeaderText, paddingX + innerCardPad, currentY + 18)

    const boxTop = currentY + (qty > 1 ? 46 : 42)
    const boxHeight = 86

    // Username box
    const userBoxX = paddingX + innerCardPad
    drawRoundedRect(ctx, userBoxX, boxTop, fieldWidth, boxHeight, 10)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CBD5E1'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = '#64748B'
    ctx.font = `700 11px ${FONT_SANS}`
    ctx.fillText('USERNAME', userBoxX + 16, boxTop + 14)

    ctx.fillStyle = '#0F1E3C'
    drawFittedText(
      ctx,
      voucher.username,
      userBoxX + 16,
      boxTop + 38,
      fieldWidth - 32,
      26,
      '700',
      FONT_MONO,
      14,
    )

    // Password box
    const passBoxX = userBoxX + fieldWidth + fieldGap
    drawRoundedRect(ctx, passBoxX, boxTop, fieldWidth, boxHeight, 10)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CBD5E1'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = '#64748B'
    ctx.font = `700 11px ${FONT_SANS}`
    ctx.fillText('PASSWORD', passBoxX + 16, boxTop + 14)

    ctx.fillStyle = '#0F1E3C'
    drawFittedText(
      ctx,
      voucher.password,
      passBoxX + 16,
      boxTop + 38,
      fieldWidth - 32,
      26,
      '700',
      FONT_MONO,
      14,
    )

    currentY += voucherCardHeight + voucherCardGap
  })

  // 4. Quick Login Instructions
  const instructionsY = metaY + metaHeight + vouchersBlockHeight + 22
  drawRoundedRect(ctx, paddingX, instructionsY, contentWidth, 138, 12)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E2E8F0'
  ctx.lineWidth = 1
  ctx.stroke()

  ctx.fillStyle = '#0F1E3C'
  ctx.font = `700 14px ${FONT_SANS}`
  ctx.fillText('Quick Login Instructions', paddingX + 20, instructionsY + 18)

  ctx.fillStyle = '#475569'
  steps.forEach((step, idx) => {
    const line = `${idx + 1}. ${step}`
    drawFittedText(
      ctx,
      line,
      paddingX + 20,
      instructionsY + 44 + idx * 21,
      contentWidth - 40,
      13,
      '500',
      FONT_SANS,
      11,
    )
  })

  // 5. Footer
  const footerY = height - 48
  ctx.fillStyle = '#64748B'
  ctx.font = `500 12px ${FONT_SANS}`
  ctx.fillText(
    'Saved offline from NETPASS • Keep your voucher credentials private and secure.',
    paddingX,
    footerY,
  )

  ctx.restore()

  // Convert canvas to PNG Blob in memory and trigger download
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result)
      } else {
        reject(new Error('Failed to generate PNG voucher card.'))
      }
    }, 'image/png')
  })

  triggerBlobDownload(blob, `NETPASS-Voucher-${safeRef}.png`)
}
