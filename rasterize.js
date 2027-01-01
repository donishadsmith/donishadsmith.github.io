
// essentially using PS1/Rasterization concepts (unlike ps1 this needs to consider depth) to make gb-like brain
const BRAINS = new Map();
const AUTO_FLIP = document.getElementById("auto_flip");

var TOUCH_X0 = 0;
var TOUCH_X1 = 0;

const DMG = [
    [24, 57, 47],
    [63, 115, 89],
    [146, 188, 126],
    [219, 243, 164]
];

class Vertex {
    constructor(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
    }
}

function edge_cross(a, b, c) {
    return (c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x);
}

function bounding_box(vertex_0, vertex_1, vertex_2) {
    let min_x = Math.min(vertex_0.x, vertex_1.x, vertex_2.x);
    let max_x = Math.max(vertex_0.x, vertex_1.x, vertex_2.x);
    let min_y = Math.min(vertex_0.y, vertex_1.y, vertex_2.y);
    let max_y = Math.max(vertex_0.y, vertex_1.y, vertex_2.y);

    return {min_x, max_x, min_y, max_y};
}

async function decode(base64, target_type) {
    const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));

    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));

    return new target_type(await new Response(stream).arrayBuffer());
}

async function load_data() {
    const response = await fetch("tpl-fsLR_den-32k_hemi-L_midthickness.surf.gii");

    return response.text();
}

async function get_components(points_data, faces_data) {
    const vertices = await decode(points_data, Float32Array);

    const faces = await decode(faces_data, Int32Array);

    return {vertices, faces};
}

async function load_surface() {
    const text = await load_data();

    //console.log(text);

    const parser = new DOMParser();
    const xml = parser.parseFromString(text, "application/xml");
    const arrays = xml.querySelectorAll("DataArray");

    //console.log(arrays[0].getAttribute("Intent"));
    //console.log(arrays[0].getAttribute("Dim0"));
    //console.log(arrays[0].getAttribute("Dim1"));
    //console.log(arrays);

    const points_data = arrays[0].querySelector("Data").textContent.trim();
    const faces_data = arrays[1].querySelector("Data").textContent.trim();

    const results = await Promise.all([
        decode(points_data, Float32Array),
        decode(faces_data, Int32Array)
    ]);

    const vertices = results[0];
    const faces = results[1];

    //console.log(vertices);
    //console.log(faces);

    return {vertices, faces};
}

// no way am i doing decimation from scratch
async function simplify_faces(vertices, faces, target_triangles) {
    if (faces.length <= target_triangles * 3) return faces;

    const {MeshoptSimplifier} = await import(
        "https://cdn.jsdelivr.net/npm/meshoptimizer@1.0.1/meshopt_simplifier.js"
    );
    await MeshoptSimplifier.ready;

    const [wire_faces] = MeshoptSimplifier.simplify(
        faces, vertices,
        3,
        target_triangles * 3,
        0.05
    );

    return wire_faces;
}

function surface_center(vertices) {
    const y_points = [];
    const z_points = [];

    for (let index = 0; index < vertices.length; index += 3) {
        y_points.push(vertices[index + 1]);
        z_points.push(vertices[index + 2]);
    }

    const center_y = (Math.max(...y_points) + Math.min(...y_points)) / 2;
    const center_z = (Math.max(...z_points) + Math.min(...z_points)) / 2;

    return {center_y, center_z};
}

function render(ctx, vertices, faces, center, mode, is_medial) {
    const {width, height} = ctx.canvas;
    const {center_y, center_z} = center;
    const wireframe = mode === "wireframe";
    const direction = is_medial ? 1 : -1;
    const light = { x: 0.8 * direction, y: 0, z: 0.6 };

    const frame_buffer = ctx.createImageData(width, height);
    const depth_buffer = new Float32Array(width * height).fill(-Infinity);

    // would be nice if js had rust's .step_by(3)
    for (let index = 0; index < faces.length; index += 3) {
        let v0 = faces[index] * 3;
        let v1 = faces[index + 1] * 3;
        let v2 = faces[index + 2] * 3;

        let vertex_0 = new Vertex(vertices[v0], vertices[v0 + 1], vertices[v0 + 2]);
        let vertex_1 = new Vertex(vertices[v1], vertices[v1 + 1], vertices[v1 + 2]);
        let vertex_2 = new Vertex(vertices[v2], vertices[v2 + 1], vertices[v2 + 2]);

        const u = {
            x: vertex_1.x - vertex_0.x,
            y: vertex_1.y - vertex_0.y,
            z: vertex_1.z - vertex_0.z
        };

        const v = {
            x: vertex_2.x - vertex_0.x,
            y: vertex_2.y - vertex_0.y,
            z: vertex_2.z - vertex_0.z
        };

        const normal = {
            x: u.y * v.z - u.z * v.y,
            y: u.z * v.x - u.x * v.z,
            z: u.x * v.y - u.y * v.x
        };

        const length = Math.hypot(normal.x, normal.y, normal.z);

        if (length === 0) continue;

        normal.x /= length;
        normal.y /= length;
        normal.z /= length;

        const dot = (
            normal.x * light.x +
            normal.y * light.y +
            normal.z * light.z
        );

        const gray = 255 * Math.max(0, dot);

        for (const vertex of [vertex_0, vertex_1, vertex_2]) {
            const {x, y, z} = vertex;

            vertex.x = width / 2 + direction * 3 * (y - center_y);
            vertex.y = height / 2 - 3 * (z - center_z);
            vertex.z = direction * x;
        }

        let area = edge_cross(vertex_0, vertex_1, vertex_2);
        if (area === 0) continue;

        if (area < 0) {
            [vertex_1, vertex_2] = [vertex_2, vertex_1];
            area = -area;
        }

        let [step_x0, step_y0] = [vertex_2.y - vertex_1.y, vertex_1.x - vertex_2.x];
        let [step_x1, step_y1] = [vertex_0.y - vertex_2.y, vertex_2.x - vertex_0.x];
        let [step_x2, step_y2] = [vertex_1.y - vertex_0.y, vertex_0.x - vertex_1.x];

        const box = bounding_box(vertex_0, vertex_1, vertex_2);

        const min_x = Math.max(0, Math.floor(box.min_x));
        const max_x = Math.min(width - 1, Math.ceil(box.max_x));
        const min_y = Math.max(0, Math.floor(box.min_y));
        const max_y = Math.min(height - 1, Math.ceil(box.max_y));

        const point = {x: min_x + 0.5, y: min_y + 0.5};

        let row_0 = edge_cross(vertex_1, vertex_2, point);
        let row_1 = edge_cross(vertex_2, vertex_0, point);
        let row_2 = area - row_0 - row_1;

        for (let row = min_y; row < max_y + 1; row++) {
            let [weight_0, weight_1, weight_2] = [row_0, row_1, row_2];

            for (let col = min_x; col < max_x + 1; col++) {
                if (weight_0 >= 0 && weight_1 >= 0 && weight_2 >= 0) {
                    // https://simplifycpp.org/books/Graphics_Programming_Using_the_CPU.pdf
                    /*
                    / Interpolate depth
                        float z = α * z0 + β * z1 + γ * z2;
                        // Z-buffer test
                        if (z < zBuffer[y * width + x]) {
                        zBuffer[y * width + x] = z;

                    */
                    const pixel = row * width + col;

                    let z = (
                        weight_0 * vertex_0.z +
                        weight_1 * vertex_1.z +
                        weight_2 * vertex_2.z
                    ) / area;

                    if (z > depth_buffer[pixel]) {
                        depth_buffer[pixel] = z;

                        if (wireframe) {
                            const edge = Math.min(weight_0, weight_1, weight_2) / area;
                            const alpha = 255 * Math.max(0, 1 - edge / 0.16);

                            frame_buffer.data.set([gray, gray, gray, alpha], pixel * 4);
                        } else {
                            frame_buffer.data.set([gray, gray, gray, 255], pixel * 4);
                        }
                    }
                }

                weight_0 += step_x0;
                weight_1 += step_x1;
                weight_2 += step_x2;
            }

            row_0 += step_y0;
            row_1 += step_y1;
            row_2 += step_y2;
        }
    }

    return frame_buffer;
}

(async () => {
    const start_time = performance.now();

    const brain_0 = document.getElementById("brain_0").getContext("2d");
    const brain_1 = document.getElementById("brain_1").getContext("2d");

    const {vertices, faces} = await load_surface();
    const wire_promise = await simplify_faces(vertices, faces, 2600);
    const center = surface_center(vertices);
    const lateral_brain_0 = render(brain_0, vertices, faces, center, "shaded", false);
    const medial_brain_0 = render(brain_0, vertices, faces, center, "shaded", true);

    BRAINS.set("brain_0", {
        lateral: lateral_brain_0,
        medial: medial_brain_0,
        current: "lateral"
    });

    const brain_2 = document.getElementById("brain_2").getContext("2d");
    const temp_brain_2 = new OffscreenCanvas(brain_2.canvas.width, brain_2.canvas.height).getContext("2d");

    const {width, height} = brain_2.canvas;

    brain_2.imageSmoothingQuality = "high";
    temp_brain_2.imageSmoothingQuality = "high";

    BRAINS.set("brain_2", {
        current: "lateral"
    });
    const buffer = new OffscreenCanvas(brain_0.canvas.width, brain_0.canvas.height);
    const temp_brain_0 = buffer.getContext("2d");
    for (const view of ["medial", "lateral"]) {
        const frame = BRAINS.get("brain_0")[view];

        temp_brain_0.putImageData(frame, 0, 0);

        temp_brain_2.clearRect(0, 0, width, height);
        temp_brain_2.drawImage(buffer, 0, 0, width, height);

        const frame_buffer = temp_brain_2.getImageData(0, 0, width, height);
        const data = frame_buffer.data;
        for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) continue;

            const gray = data[i];
            const shade = Math.floor(gray / 64);

            data.set(DMG[shade], i);
        }

        BRAINS.get("brain_2")[view] = frame_buffer;
    }

    const wire_faces = await wire_promise;
    const lateral_brain_1 = render(brain_1, vertices, wire_faces, center, "wireframe", false);
    const medial_brain_1 = render(brain_1, vertices, wire_faces, center, "wireframe", true);

    BRAINS.set("brain_1", {
        lateral: lateral_brain_1,
        medial: medial_brain_1,
        current: "lateral"
    });

    for (const ctx of [brain_0, brain_1, brain_2]) {
        const brain = BRAINS.get(ctx.canvas.id);

        ctx.putImageData(brain[brain.current], 0, 0);

        ctx.canvas.addEventListener("click", () => {
            brain.current = brain.current === "lateral" ? "medial": "lateral";

            ctx.putImageData(brain[brain.current], 0, 0);
        });
    }

    AUTO_FLIP.addEventListener("click", () => {
        for (const ctx of [brain_0, brain_1, brain_2]) {
            const brain = BRAINS.get(ctx.canvas.id);

            brain.current = brain.current === "lateral" ? "medial": "lateral";

            ctx.putImageData(brain[brain.current], 0, 0);
        }
    });

    document.addEventListener("touchstart", (event) => {
        TOUCH_X0 = event.touches[0].screenX;
    });

    document.addEventListener("touchend", (event) => {
        TOUCH_X1 = event.changedTouches[0].screenX;

        const dx = TOUCH_X1 - TOUCH_X0;

        if (Math.abs(dx) < 30) {
            return;
        }

        for (const ctx of [brain_0, brain_1, brain_2]) {
            const brain = BRAINS.get(ctx.canvas.id);

            brain.current = dx > 0 ? "medial" : "lateral";

            ctx.putImageData(brain[brain.current], 0, 0);
        }
    });

    document.addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) {
            event.preventDefault();

            return;
        }

        for (const ctx of [brain_0, brain_1, brain_2]) {
            const brain = BRAINS.get(ctx.canvas.id);

            brain.current = ["ArrowLeft", "a", "A"].includes(event.key) ? "lateral" : "medial";

            ctx.putImageData(brain[brain.current], 0, 0);
        }
    });

    const end_time = performance.now();
    console.log(`Rendered in ${(end_time - start_time)} ms`);
})();

