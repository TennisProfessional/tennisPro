export const videoLibrary = $state({
    videos: []
});

export function addVideo(file) {
    const video = {
        id: crypto.randomUUID(),
        name: file.name,
        file: file,
        url: URL.createObjectURL(file),
        uploadedAt: new Date(),
        date: new Date().toISOString().slice(0, 10),
        surface: '',
        type: '',
        status: 'processing',
        player: ''
    };

    videoLibrary.videos.push(video);
}
