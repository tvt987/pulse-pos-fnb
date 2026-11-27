import { useMemo } from 'react';
import { generateScannableQrMatrix, qrMatrixToSvgPath } from '../engines/vietQrEngine';

interface QrCodeSvgProps {
  value: string;
  className?: string;
  bgColor?: string;
  fgColor?: string;
  quietZone?: number;
  ariaLabel?: string;
}

/**
 * Renders a genuine, ISO/IEC 18004 scannable QR code completely offline
 * using a single high-precision SVG <path> with configurable quiet zone.
 */
export function QrCodeSvg({
  value,
  className = 'h-40 w-40',
  bgColor = '#ffffff',
  fgColor = '#0f172a',
  quietZone = 2,
  ariaLabel = 'QR Code',
}: QrCodeSvgProps) {
  const { viewBoxSize, pathD } = useMemo(() => {
    const matrix = generateScannableQrMatrix(value);
    return {
      viewBoxSize: matrix.length + quietZone * 2,
      pathD: qrMatrixToSvgPath(matrix, quietZone),
    };
  }, [value, quietZone]);

  return (
    <svg
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      className={className}
      shapeRendering="crispEdges"
      role="img"
      aria-label={ariaLabel}
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill={bgColor} />
      <path d={pathD} fill={fgColor} />
    </svg>
  );
}
