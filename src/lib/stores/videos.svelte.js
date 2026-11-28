import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

export const videoLibrary = $state({ videos: [] });

export function addVideo(file) {
	videoLibrary.videos.push({
		id: crypto.randomUUID(),
		name: file.name,
		file,
		url: URL.createObjectURL(file),
		uploadedAt: new Date()
	});
}

export function uploadFromInput(event) {
	const input = event.currentTarget;
	const file = input.files?.[0];
	if (!file) return;
	addVideo(file);
	input.value = '';
	goto(resolve('/library'));
}
