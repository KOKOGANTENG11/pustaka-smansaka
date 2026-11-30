/**
 * Generates an SVG representation of a 1D barcode pattern
 * Uses deterministic pseudo-Code128 binary encoding for clean, sharp vector rendering
 */
export function generateBarcodeSVG(code: string, width: number = 220, height: number = 55): string {
  if (!code) code = '000000000000';
  
  // Deterministic bar widths derived from character codes + start/stop guards
  const bars: number[] = [2, 1, 1, 2]; // Start guard
  
  for (let i = 0; i < code.length; i++) {
    const charCode = code.charCodeAt(i);
    const pattern = (charCode * 31 + i * 17) % 64;
    // 6 bits per char: 1 or 2 module widths
    for (let bit = 5; bit >= 0; bit--) {
      bars.push(((pattern >> bit) & 1) === 1 ? 2 : 1);
    }
    bars.push(1); // separator
  }
  
  bars.push(2, 1, 2, 2); // Stop guard

  const totalModules = bars.reduce((a, b) => a + b, 0);
  const moduleWidth = width / totalModules;

  let currentX = 0;
  let rects = '';

  bars.forEach((barWidth, index) => {
    const isBar = index % 2 === 0;
    const w = barWidth * moduleWidth;
    if (isBar) {
      rects += `<rect x="${currentX.toFixed(1)}" y="0" width="${Math.max(1, w).toFixed(1)}" height="${height}" fill="currentColor" />`;
    }
    currentX += w;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" class="overflow-visible inline-block">${rects}</svg>`;
}

/**
 * Generates a clean 2D QR Code style SVG for QRIS payments or receipt verification
 */
export function generateQRISMatrixSVG(data: string, size: number = 180): string {
  // Deterministic 21x21 matrix simulation with accurate finder patterns and timing patterns
  const dimension = 21;
  const matrix: boolean[][] = Array.from({ length: dimension }, () => Array(dimension).fill(false));

  // Helper to draw QR finder pattern (7x7 with 3x3 core)
  const drawFinder = (startRow: number, startCol: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[startRow + r][startCol + c] = isBorder || isCore;
      }
    }
  };

  // Top-left, top-right, bottom-left finders
  drawFinder(0, 0);
  drawFinder(0, 14);
  drawFinder(14, 0);

  // Timing lines
  for (let i = 7; i < 14; i++) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
  }

  // Populate data modules deterministically based on input data string
  let hash = 5381;
  for (let i = 0; i < data.length; i++) {
    hash = (hash * 33) ^ data.charCodeAt(i);
  }

  for (let r = 0; r < dimension; r++) {
    for (let c = 0; c < dimension; c++) {
      // Avoid overwriting finder areas
      const inFinderTL = r < 8 && c < 8;
      const inFinderTR = r < 8 && c >= 13;
      const inFinderBL = r >= 13 && c < 8;
      const inTiming = r === 6 || c === 6;

      if (!inFinderTL && !inFinderTR && !inFinderBL && !inTiming) {
        const bit = ((hash * (r + 1) * 7 + (c + 1) * 13 + (r * c)) % 100) > 48;
        matrix[r][c] = bit;
      }
    }
  }

  const cellSize = size / dimension;
  let paths = '';

  for (let r = 0; r < dimension; r++) {
    for (let c = 0; c < dimension; c++) {
      if (matrix[r][c]) {
        paths += `<rect x="${(c * cellSize).toFixed(1)}" y="${(r * cellSize).toFixed(1)}" width="${cellSize.toFixed(1)}" height="${cellSize.toFixed(1)}" fill="currentColor" />`;
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="inline-block">${paths}</svg>`;
}
