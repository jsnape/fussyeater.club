const FRACTIONS: Array<[number, string]> = [
	[0.125, '⅛'],
	[0.25, '¼'],
	[0.333, '⅓'],
	[0.5, '½'],
	[0.667, '⅔'],
	[0.75, '¾']
];

export function formatScaledQuantity(quantity: number | null, factor: number): string {
	if (quantity === null) return '';
	const scaled = quantity * factor;
	if (scaled <= 0) return '0';

	// For larger weights/volumes like grams or ml, round cleanly
	if (scaled >= 20) {
		return String(Math.round(scaled));
	}

	const whole = Math.floor(scaled);
	const frac = scaled - whole;

	if (frac < 0.06) {
		return String(whole);
	}
	if (frac > 0.94) {
		return String(whole + 1);
	}

	for (const [val, symbol] of FRACTIONS) {
		if (Math.abs(frac - val) <= 0.06) {
			return whole > 0 ? `${whole}${symbol}` : symbol;
		}
	}

	return Number(scaled.toFixed(1)).toString();
}
