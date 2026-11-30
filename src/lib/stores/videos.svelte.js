import { goto } from '$app/navigation';
import { resolve } from '$app/paths';

export const videoLibrary = $state({ videos: [] });

export function addVideo(file) {
	const id = crypto.randomUUID();
	videoLibrary.videos.push({
		id,
		name: file.name,
		file,
		url: URL.createObjectURL(file),
		uploadedAt: new Date()
	});
	return id;
}

export function uploadFromInput(event) {
	const input = event.currentTarget;
	const file = input.files?.[0];
	if (!file) return;
	const id = addVideo(file);
	input.value = '';
	goto(resolve('/matches') + `?id=${id}`);
}
