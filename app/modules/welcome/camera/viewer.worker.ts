import { FaceDetector, FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision";
import { columns, rows, primary, direction, silhouette, type Head, type ViewerReply } from "./viewer";

function send(value: ViewerReply) {
  self.postMessage(value, { transfer: typeof value === "string" ? [] : [value.mask.buffer] });
}

async function start() {
  const root = new URL("../", self.location.href);
  const files = await FilesetResolver.forVisionTasks(new URL("runtime", root).href);
  const detector = await FaceDetector.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL("blaze_face_short_range.tflite", root).href },
    runningMode: "VIDEO",
    minDetectionConfidence: 0.55,
  });
  const segmenter = await ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetPath: new URL("selfie_segmenter.tflite", root).href },
    runningMode: "VIDEO",
    outputCategoryMask: false,
    outputConfidenceMasks: true,
  });
  let previous: Head | undefined;
  let lastSeen = 0;
  self.onmessage = ({ data: frame }: MessageEvent<ImageData>) => {
    try {
      const time = performance.now();
      const aspect = frame.width / frame.height;
      const heads = detector
        .detectForVideo(frame, time)
        .detections.flatMap(({ boundingBox: b, categories }) =>
          b
            ? [
                {
                  x: (b.originX + b.width / 2) / frame.width,
                  y: (b.originY + b.height / 2) / frame.height,
                  width: b.width / frame.width,
                  score: categories[0].score,
                },
              ]
            : [],
        );
      const head = primary(heads, previous);
      if (head) {
        previous = head;
        lastSeen = time;
      } else if (time - lastSeen > 350) previous = undefined;
      let mask = new Uint8Array(columns * rows);
      if (previous) {
        const focus = previous;
        segmenter.segmentForVideo(frame, time, (result) => {
          const person = result.confidenceMasks?.[0];
          if (!person) throw new Error("No person mask");
          mask = silhouette(person.getAsFloat32Array(), person.width, person.height, focus, aspect);
        });
      }
      send({ kind: "front", ...direction(previous), aspect, mask });
    } catch {
      send("failed");
    }
  };
  send("ready");
}
void start().catch(() => send("failed"));
