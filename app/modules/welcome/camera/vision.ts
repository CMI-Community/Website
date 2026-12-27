import { FaceDetector, FilesetResolver, ImageSegmenter } from "@mediapipe/tasks-vision";
import { primary, direction, silhouette, type Head, type Reflection } from "./viewer";
import { outline } from "./lightweight";

// The worker and the page use identical models, but the latter can use a
// detached HTML canvas on devices without working worker WebGL.
export async function vision(createCanvas: () => HTMLCanvasElement | OffscreenCanvas, signal?: AbortSignal) {
  const root = new URL("/welcome/vision/", self.location.origin);
  const files = await FilesetResolver.forVisionTasks(new URL("runtime", root).href);
  signal?.throwIfAborted();
  const detector = await FaceDetector.createFromOptions(files, {
    canvas: createCanvas(),
    baseOptions: { modelAssetPath: new URL("blaze_face_short_range.tflite", root).href },
    runningMode: "VIDEO",
    minDetectionConfidence: 0.55,
  });
  if (signal?.aborted) {
    detector.close();
    signal.throwIfAborted();
  }
  let segmenter: ImageSegmenter | undefined;
  signal?.addEventListener(
    "abort",
    () => {
      detector.close();
      segmenter?.close();
    },
    { once: true },
  );
  try {
    segmenter = await ImageSegmenter.createFromOptions(files, {
      canvas: createCanvas(),
      baseOptions: { modelAssetPath: new URL("selfie_segmenter.tflite", root).href },
      runningMode: "VIDEO",
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  } catch {
    // The face position is still useful when the mask model is unavailable.
  }
  if (signal?.aborted) {
    segmenter?.close();
    signal.throwIfAborted();
  }
  let previous: Head | undefined;
  let lastSeen = 0;
  return (frame: ImageData): Reflection => {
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
    let mask: Reflection["mask"] | undefined;
    if (previous && segmenter) {
      const focus = previous;
      try {
        segmenter.segmentForVideo(frame, time, (result) => {
          const person = result.confidenceMasks?.[0];
          if (person)
            mask = silhouette(person.getAsFloat32Array(), person.width, person.height, focus, aspect);
        });
      } catch {
        segmenter.close();
        segmenter = undefined;
      }
    }
    return {
      kind: "front",
      ...direction(previous),
      aspect,
      lightweight: !segmenter || (!!previous && !mask),
      mask: mask ?? outline(previous, aspect),
    };
  };
}
