import { HIDDEN_ONES_CHARACTERS } from '@/data/hiddenOnesData';
import { RoundDetail } from '@/types/fgc';

export interface ParsedMatchScreenshot {
  userScore: number;
  oppScore: number;
  won: boolean;
  verdictLabel: string;
  confidence: 'high' | 'medium' | 'low';
  rounds: RoundDetail[];
  detectedMyChars: string[];
  detectedOppChars: string[];
  rawCenterText: string;
}

const WIN_VERDICT_REGEX = /(得胜|胜利|完胜|大胜|险胜|获胜|\bVICTORY\b|\bWIN\b|\bWINNER\b)/i;
const LOSS_VERDICT_REGEX = /(惜败|落败|惨败|完败|失败|\bDEFEAT\b|\bLOSE\b|\bLOSER\b)/i;

function preprocessRegionToDataUrl(
  img: HTMLImageElement,
  sxRatio: number,
  syRatio: number,
  swRatio: number,
  shRatio: number,
  scale = 2.2
): string {
  const sx = Math.floor(img.naturalWidth * sxRatio);
  const sy = Math.floor(img.naturalHeight * syRatio);
  const sw = Math.floor(img.naturalWidth * swRatio);
  const sh = Math.floor(img.naturalHeight * shRatio);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(sw * scale));
  canvas.height = Math.max(1, Math.floor(sh * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  // Convert to high-contrast grayscale (light text on dark teal UI -> crisp dark text on white!)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    // Invert dark background so OCR sees dark glyphs on light background
    const val = lum > 95 ? 0 : 255;
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
    data[i + 3] = 255;
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = dataUrl;
  });
}

function extractCharsInOrder(text: string): string[] {
  const found: { en: string; index: number }[] = [];
  for (const ch of HIDDEN_ONES_CHARACTERS) {
    // Skip single-character names unless surrounded cleanly to avoid false positives
    if (ch.zh.length === 1) continue;
    const idx = text.indexOf(ch.zh);
    if (idx !== -1) {
      found.push({ en: ch.en, index: idx });
    }
  }
  return found.sort((a, b) => a.index - b.index).map((f) => f.en);
}

/**
 * Checks the bottom-right edge glow (x: 0.80..1.00, y: 0.95..1.00) of an in-match
 * "The Hidden Ones" round-end screenshot:
 * - Win (`第X局 · 胜`): bright orange/amber glow along the bottom-right edge
 * - Loss (`第X局 · 败`): cool gray / low saturation
 */
export function detectRoundGlowColor(img: HTMLImageElement): 'orange' | 'gray' {
  const sx = Math.floor(img.naturalWidth * 0.80);
  const sy = Math.floor(img.naturalHeight * 0.95);
  const sw = Math.max(1, Math.floor(img.naturalWidth * 0.20));
  const sh = Math.max(1, Math.floor(img.naturalHeight * 0.05));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'gray';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const data = ctx.getImageData(0, 0, sw, sh).data;
  let orangePixels = 0;
  const totalPixels = Math.max(1, data.length / 4);

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    if (r >= 150 && r - b >= 75 && g >= 40 && g <= 185) {
      orangePixels++;
    }
  }

  return orangePixels / totalPixels >= 0.08 ? 'orange' : 'gray';
}

export interface ParsedRoundScreenshot {
  roundNumber: number | null;
  won: boolean;
  glow: 'orange' | 'gray';
  rawText: string;
}

/**
 * Parses an in-match "The Hidden Ones" KO screenshot (`第 1 局 · 胜` with orange glow
 * or `第 1 局 · 败` with gray edge).
 */
export async function analyzeRoundEndScreenshot(
  imageDataUrl: string,
  onProgress?: (msg: string) => void
): Promise<ParsedRoundScreenshot> {
  onProgress?.('Checking round glow (orange = win, gray = loss)...');
  const img = await loadImage(imageDataUrl);
  const glow = detectRoundGlowColor(img);

  const badgeUrl = preprocessRegionToDataUrl(img, 0.78, 0.78, 0.21, 0.20, 2.5);
  onProgress?.('Reading 第X局 · 胜/败 badge...');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('chi_sim');
  try {
    const res = await worker.recognize(badgeUrl);
    const rawText = res.data.text || '';
    const roundMatch = rawText.match(/第?\s*([1-5])\s*局/);
    const roundNumber = roundMatch ? Number(roundMatch[1]) : null;
    const hasWin = rawText.includes('胜');
    const hasLoss = rawText.includes('败');

    let won = glow === 'orange';
    if (hasWin && !hasLoss) won = true;
    else if (hasLoss && !hasWin) won = false;

    return { roundNumber, won, glow, rawText };
  } finally {
    await worker.terminate();
  }
}

/**
 * Parses a "The Hidden Ones" Chinese Match Details (`对战详情`) screenshot:
 * - Header center: verdict (`惜败` / `落败` / `胜利` / `得胜`)
 * - Center column rows (`第一回`..`第五回`): each row says `得胜` (left win) or `落败` (left loss)
 * - Left column: user's characters (`冯宝宝`, `夏禾`, `凌九`, ...)
 * - Right column: opponent's characters (`冯宝宝`, `诸葛青`, `巴伦`, ...)
 */
export async function analyzeHiddenOnesScreenshot(
  imageDataUrl: string,
  onProgress?: (msg: string) => void
): Promise<ParsedMatchScreenshot | null> {
  onProgress?.('Preparing screenshot regions...');
  const img = await loadImage(imageDataUrl);

  // Crop regions tuned for The Hidden Ones `对战详情` landscape screenshot
  const headerUrl = preprocessRegionToDataUrl(img, 0.36, 0.08, 0.28, 0.16, 2.5);
  const centerUrl = preprocessRegionToDataUrl(img, 0.40, 0.22, 0.20, 0.76, 2.4);
  const leftCharsUrl = preprocessRegionToDataUrl(img, 0.05, 0.22, 0.20, 0.76, 2.0);
  const rightCharsUrl = preprocessRegionToDataUrl(img, 0.62, 0.22, 0.16, 0.76, 2.0);

  onProgress?.('Loading Chinese OCR engine (first scan takes ~5s)...');
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('chi_sim');

  try {
    onProgress?.('Reading match verdict (惜败 / 得胜)...');
    const [headerRes, centerRes] = await Promise.all([
      worker.recognize(headerUrl),
      worker.recognize(centerUrl),
    ]);

    const headerText = headerRes.data.text || '';
    const centerText = centerRes.data.text || '';

    // Parse per-row win/loss tokens in center column
    const winMatches = centerText.match(/得胜|胜利|获胜|胜/g) || [];
    const lossMatches = centerText.match(/落败|惜败|失败|败/g) || [];

    // Filter out header false words, walk line by line to preserve round order
    const roundOutcomes: boolean[] = [];
    for (const rawLine of centerText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.includes('得胜') || line.includes('胜利') || line.includes('获胜')) {
        roundOutcomes.push(true);
      } else if (line.includes('落败') || line.includes('惜败') || line.includes('失败')) {
        roundOutcomes.push(false);
      }
    }

    let wins = roundOutcomes.filter(Boolean).length;
    let losses = roundOutcomes.filter((x) => !x).length;

    // Fallback to raw token counts if line splitting missed rows
    if (wins + losses < 3 && (winMatches.length > 0 || lossMatches.length > 0)) {
      wins = Math.min(3, winMatches.length);
      losses = Math.min(3, lossMatches.length);
    }

    // Read character names on both sides (best effort)
    onProgress?.('Detecting 3v3 character teams...');
    const [leftRes, rightRes] = await Promise.all([
      worker.recognize(leftCharsUrl),
      worker.recognize(rightCharsUrl),
    ]);
    const detectedMyChars = extractCharsInOrder(leftRes.data.text || '');
    const detectedOppChars = extractCharsInOrder(rightRes.data.text || '');

    // Determine header verdict
    const headerSaysLoss = LOSS_VERDICT_REGEX.test(headerText);
    const headerSaysWin = WIN_VERDICT_REGEX.test(headerText);

    // Clamp into valid 3v3 elimination score (winner must have 3)
    let userScore = wins;
    let oppScore = losses;
    let won = userScore > oppScore;
    let confidence: 'high' | 'medium' | 'low' = 'low';

    if (wins + losses >= 3 && (wins === 3 || losses === 3) && wins !== losses) {
      won = wins === 3;
      userScore = Math.min(3, wins);
      oppScore = Math.min(3, losses);
      confidence = 'high';
    } else if (headerSaysLoss && !headerSaysWin) {
      won = false;
      oppScore = 3;
      userScore = Math.min(2, wins);
      confidence = 'medium';
    } else if (headerSaysWin && !headerSaysLoss) {
      won = true;
      userScore = 3;
      oppScore = Math.min(2, losses);
      confidence = 'medium';
    } else if (wins + losses > 0) {
      won = wins >= losses;
      if (won) {
        userScore = 3;
        oppScore = Math.min(2, losses);
      } else {
        oppScore = 3;
        userScore = Math.min(2, wins);
      }
      confidence = 'low';
    } else {
      return null;
    }

    const totalRounds = Math.min(5, userScore + oppScore);
    const rounds: RoundDetail[] = [];
    for (let i = 0; i < totalRounds; i++) {
      rounds.push({
        round: i + 1,
        myChar: detectedMyChars[Math.min(i, Math.max(0, detectedMyChars.length - 1))] || `Char ${Math.min(3, i + 1)}`,
        oppChar: detectedOppChars[Math.min(i, Math.max(0, detectedOppChars.length - 1))] || `Opp ${Math.min(3, i + 1)}`,
        won: roundOutcomes[i] ?? (i < userScore),
      });
    }

    const verdictLabel = won
      ? userScore === 3 && oppScore === 0
        ? '完胜 (Clean Sweep 3–0)'
        : '得胜 (Victory)'
      : oppScore === 3 && userScore === 2
      ? '惜败 (Narrow Defeat 2–3)'
      : '落败 (Defeat)';

    return {
      userScore,
      oppScore,
      won,
      verdictLabel,
      confidence,
      rounds,
      detectedMyChars,
      detectedOppChars,
      rawCenterText: `${headerText}\n${centerText}`.trim(),
    };
  } finally {
    await worker.terminate();
  }
}
