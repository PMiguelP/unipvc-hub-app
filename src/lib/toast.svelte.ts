export const toast = $state({ message: '' });

let timer: ReturnType<typeof setTimeout> | undefined;

export function showToast(message: string): void {
	clearTimeout(timer);
	toast.message = message;
	timer = setTimeout(() => (toast.message = ''), 4000);
}
