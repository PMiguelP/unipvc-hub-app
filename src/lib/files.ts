const MB = 1024 * 1024;
const MAX_FILE_SIZE = 10 * MB;
const MAX_NOTE_TOTAL = 50 * MB;
const MAX_NOTE_IMAGES = 10;
const MAX_NOTE_PDFS = 3;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface FileInfo {
	name: string;
	size: number;
	type: string;
}

function findInvalidFile(files: FileInfo[], types: string[]): string {
	for (const file of files) {
		if (!types.includes(file.type)) return `O formato de «${file.name}» não é aceite.`;
		if (file.size > MAX_FILE_SIZE) return `«${file.name}» ultrapassa o limite de 10 MB.`;
	}
	return '';
}

export function validateImages(files: FileInfo[]): string {
	return findInvalidFile(files, IMAGE_TYPES);
}

export function validateNoteFiles(files: FileInfo[], existing: FileInfo[] = []): string {
	const invalid = findInvalidFile(files, [...IMAGE_TYPES, 'application/pdf']);
	if (invalid) return invalid;

	const all = [...existing, ...files];
	const pdfs = all.filter((file) => file.type === 'application/pdf').length;
	const total = all.reduce((sum, file) => sum + file.size, 0);
	if (pdfs > MAX_NOTE_PDFS || all.length - pdfs > MAX_NOTE_IMAGES || total > MAX_NOTE_TOTAL) {
		return 'Cada apontamento aceita até 10 imagens e 3 PDF, com 50 MB no total.';
	}
	return '';
}
