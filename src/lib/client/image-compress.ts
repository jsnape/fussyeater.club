export async function compressRecipeImage(
	file: File,
	maxWidth = 1400,
	quality = 0.82
): Promise<File> {
	// Skip compression if already small WebP/AVIF or running outside browser canvas
	if (typeof document === 'undefined' || (file.type === 'image/webp' && file.size < 350_000)) {
		return file;
	}

	const bitmap = await createImageBitmap(file);
	const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
	const targetWidth = Math.round(bitmap.width * scale);
	const targetHeight = Math.round(bitmap.height * scale);

	const canvas = document.createElement('canvas');
	canvas.width = targetWidth;
	canvas.height = targetHeight;

	const ctx = canvas.getContext('2d');
	if (!ctx) {
		bitmap.close();
		return file;
	}

	ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
	bitmap.close();

	const blob = await new Promise<Blob | null>((resolve) =>
		canvas.toBlob(resolve, 'image/webp', quality)
	);

	if (!blob) return file;

	return new File([blob], file.name.replace(/\.[^.]+$/, '.webp'), {
		type: 'image/webp'
	});
}
