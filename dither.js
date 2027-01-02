// psx dither matrix is just (value >> 1) - 4 aplied to the 4x4 Bayer matrix
// goung from rgb888 -> rgb222 (dicarding 6 bits); 2 bits per channel where each channel has a max val of 3 (0, 1, 2, 3)
// for 4 possible values, resulting in 4 ^3 = 64 possible colors; quantization is 2^6 = 64 expansion factor 255 / 3 = 85;
// requires 8 by 8 matrix
// i will avoid 1 am debugging
const BAYER_MATRIX = [
  [ 0, 32,  8, 40,  2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44,  4, 36, 14, 46,  6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [ 3, 35, 11, 43,  1, 33,  9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47,  7, 39, 13, 45,  5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21]
];

const PORTRAIT = document.getElementById("portrait");
const PORTRAITS = new Map();

(async () => {
    const jpeg = await fetch("assets/pic.jpg");
    const blob = await jpeg.blob();
    const bitmap = await createImageBitmap(blob);

    const portrait = PORTRAIT.getContext("2d");

    portrait.drawImage(bitmap, 0, 0, PORTRAIT.width, PORTRAIT.height);

    const original_frame_buffer = portrait.getImageData(0, 0, PORTRAIT.width, PORTRAIT.height);

    const width = 144;
    const height = 108;

    const ctx = new OffscreenCanvas(width, height).getContext("2d");
    ctx.drawImage(bitmap, 0, 0, width, height);

    const original_frame_buffer_data = ctx.getImageData(0, 0, width, height).data;

    const dithered_frame_buffer = ctx.createImageData(width, height);
    const dithered_frame_buffer_data = dithered_frame_buffer.data;

    for (let row = 0; row < height; row++) {
        for (let col = 0; col < width; col++) {
            const index = (row * width + col) * 4;

            const r = original_frame_buffer_data[index];
            const g = original_frame_buffer_data[index + 1];
            const b = original_frame_buffer_data[index + 2];

            const offset = (BAYER_MATRIX[row & 0x07][col & 0x07]) / 64;
            dithered_frame_buffer_data[index] = Math.floor(r / 85 + offset) * 85;
            dithered_frame_buffer_data[index + 1] = Math.floor(g / 85 + offset) * 85;
            dithered_frame_buffer_data[index + 2] = Math.floor(b / 85 + offset) * 85;

            dithered_frame_buffer_data[index + 3] = original_frame_buffer_data[index + 3]
        }
    }

    PORTRAITS.set("original", original_frame_buffer);
    PORTRAITS.set("dithered", dithered_frame_buffer);

    let current = "original";

    PORTRAIT.addEventListener("click", () => {
        current = current === "original" ? "dithered" : "original";

        const frame = PORTRAITS.get(current);

        PORTRAIT.width = frame.width;
        PORTRAIT.height = frame.height;

        PORTRAIT.style.imageRendering = current === "dithered" ? "pixelated" : "auto";

        portrait.putImageData(frame, 0, 0);
    });
})();
