/*
 * A browser and Node compatible subset of the Book Scanner controller.
 * Preserve the controller's event ports, node properties and camera IDs.
 * Device operations are simulated. No hardware or network calls belong here.
 */
(function (root) {
  "use strict";

  const definitions = {
    start:  { output: "Trigger", props: {} },
    lights: { output: "Next", props: { state: true, brightness: 80 } },
    delay:  { output: "Next", props: { ms: 1000 } },
    camera: { output: "Next", props: { camera: "both", mode: "Take Picture", resolution: "9248x6944" } },
  };
  const photoSizes = {
    "9248x6944": "64 MP · 9248 × 6944",
    "3840x2160": "4K · 3840 × 2160",
    "1920x1080": "1080p · 1920 × 1080",
    instant: "Preview · 1280 × 720",
  };
  function selectedCameras(value) {
    if (!["0", "1", 0, 1, "both"].includes(value)) throw new RangeError("Unknown camera");
    return value === "both" ? [0, 1] : [Number(value)];
  }

  function buildGraph({ brightness = 80, ms = 1000, camera = "both", resolution = "9248x6944" } = {}) {
    if (!Number.isInteger(ms) || ms < 0 || ms > 5000) throw new RangeError("Delay must be 0–5000 ms");
    if (!Number.isInteger(brightness) || brightness < 1 || brightness > 100) {
      throw new RangeError("Brightness must be 1–100%");
    }
    if (!Object.hasOwn(photoSizes, resolution)) throw new RangeError("Unknown resolution");
    selectedCameras(camera);
    const nodes = [];
    const links = [];
    function addNode(type, props) {
      const previous = nodes.at(-1);
      const id = nodes.length + 1;
      nodes.push({ id, type, props: { ...definitions[type].props, ...props } });
      if (previous) {
        links.push({ fromNode: previous.id, fromPort: definitions[previous.type].output,
          toNode: id, toPort: "Trigger", type: "event" });
      }
    }
    addNode("start", {});
    addNode("lights", { brightness });
    addNode("delay", { ms });
    addNode("camera", { camera, resolution });
    return { nodes, links };
  }

  function wait(ms, signal) {
    return new Promise((resolve, reject) => {
      function abort() {
        clearTimeout(timer);
        reject(signal.reason);
      }
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", abort);
        resolve();
      }, ms);
      if (signal) {
        if (signal.aborted) abort();
        else signal.addEventListener("abort", abort, { once: true });
      }
    });
  }

  // The short display pauses make the active step visible. They are not hardware timings.
  async function run(settings = {}, options = {}) {
    const { signal = new AbortController().signal, emit = () => {}, sleep = wait } = options;
    const { nodes, links } = buildGraph(settings);
    const offline = Boolean(settings.cameraTwoOffline);
    const nodeById = id => nodes.find(n => n.id === id);
    const outgoing = (id, port) => links.filter(l => l.fromNode === id && l.fromPort === port);
    let node = nodes[0];
    let lighting = false;
    let pages = [];
    try {
      while (node) {
        signal.throwIfAborted();
        const { type, props } = node;
        if (type === "lights") lighting = true;
        emit({ type, props: { ...props } });
        await sleep(type === "delay" ? props.ms : 360, signal);
        signal.throwIfAborted();
        if (type === "camera") {
          const ids = selectedCameras(props.camera);
          if (offline && ids.includes(1)) {
            emit({ type: "unavailable", camera: 1 });
            return { status: "unavailable", pages: [] };
          }
          // Count the selection only after the entire simulated request succeeds.
          pages = ids.map(id => ({ camera: id, resolution: props.resolution }));
        }
        const [link] = outgoing(node.id, definitions[type].output);
        node = link ? nodeById(link.toNode) : null;
      }
      return { status: "complete", pages };
    } catch (error) {
      if (signal.aborted) return { status: "stopped", pages: [] };
      throw error;
    } finally {
      if (lighting) emit({ type: "lightsOff" });
    }
  }

  const api = { buildGraph, selectedCameras, photoSizes, run };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ScannerWorkflow = api;
})(globalThis);
