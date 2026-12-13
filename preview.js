"use strict";
const $ = id => document.getElementById(id);
const workflow = window.ScannerWorkflow;
const pages = [...document.querySelectorAll(".page")];
const defaults = workflow.buildGraph().nodes.map(n => n.props);
const steps = ["start", "lights", "delay", "camera"];
let controller = null;
let started = 0;

for (const [id, label] of Object.entries(workflow.photoSizes)) {
  $("size").add(new Option(label, id));
}

function settings() {
  return {
    ms: Number($("ms").value), brightness: Number($("brightness").value),
    camera: $("side").value, resolution: $("size").value,
    cameraTwoOffline: $("fail").checked,
  };
}

function log(message) {
  const li = document.createElement("li");
  const stamp = document.createElement("time");
  stamp.textContent = ((performance.now() - started) / 1000).toFixed(2) + " s";
  li.append(stamp, document.createTextNode(message));
  $("events").append(li);
}

function result(status, title, detail, count = 0, error = false) {
  $("status").textContent = status;
  $("status").dataset.state = error ? "error" : "normal";
  $("outcome").textContent = title;
  $("detail").textContent = detail;
  $("count").textContent = count;
  $("unit").textContent = count === 1 ? "page" : "pages";
}

function prepare() {
  const plan = settings();
  $("percent").textContent = plan.brightness + "%";
  $("meter").textContent = "Lights off";
  for (const id of steps) $(id).className = "step";
  pages.forEach((page, i) => {
    const selected = workflow.selectedCameras(plan.camera).includes(i);
    page.classList.toggle("muted", !selected);
    page.classList.remove("captured", "lost");
    const side = i ? "Right page" : "Left page";
    $("cam" + (i + 1)).textContent = "0" + (i + 1) + " · " + (selected ? side : "Skipped");
  });
}

function reset() {
  if (controller) return;
  $("brightness").value = defaults[1].brightness;
  $("ms").value = defaults[2].ms;
  $("side").value = defaults[3].camera;
  $("size").value = defaults[3].resolution;
  $("fail").checked = false;
  prepare();
  result("Ready", "Ready for a test run", "Choose your settings, then press Run preview.");
  $("events").replaceChildren(Object.assign(document.createElement("li"), {
    textContent: "Activity from the next test will appear here."
  }));
}

function showStep({ type, props }) {
  if (type === "lightsOff") {
    $("meter").textContent = "Lights off";
    log("Lights off.");
    return;
  }
  if (type === "unavailable") {
    $("camera").className = "step error";
    pages[1].classList.add("lost");
    $("cam2").textContent = "02 · Offline";
    log("Camera 2 unavailable. No pages counted.");
    return;
  }
  const i = steps.indexOf(type);
  if (i > 0) $(steps[i - 1]).className = "step done";
  $(type).className = "step active";
  let message;
  if (type === "start") message = "Started a simulated scan.";
  if (type === "lights") {
    $("meter").textContent = "Lights " + props.brightness + "%";
    message = "Set lighting to " + props.brightness + "%.";
  }
  if (type === "delay") message = "Waiting " + props.ms + " ms for the page to settle.";
  if (type === "camera") {
    const names = workflow.selectedCameras(props.camera).map(i => i + 1);
    message = "Requesting camera " + names.join(" and ") + " at " + workflow.photoSizes[props.resolution] + ".";
  }
  log(message);
  result("Running", ["Starting", "Lighting the book", "Waiting for the page", "Checking cameras"][i], message);
}

async function runOrStop() {
  if (controller) {
    controller.abort();
    return;
  }
  controller = new AbortController();
  $("settings").disabled = $("reset").disabled = true;
  $("run").textContent = "■  Stop";
  $("run").classList.add("stop");
  $("events").replaceChildren();
  prepare();
  started = performance.now();
  try {
    const outcome = await workflow.run(settings(), { signal: controller.signal, emit: showStep });
    const active = document.querySelector(".step.active");
    if (active) active.className = "step";
    if (outcome.status === "complete") {
      $("camera").className = "step done";
      for (const page of outcome.pages) pages[page.camera].classList.add("captured");
      const count = outcome.pages.length;
      log(count === 2 ? "Both simulated pages counted." : "One simulated page counted.");
      result("Complete", count === 2 ? "Spread complete" : "Single page complete",
        "Simulated capture at " + workflow.photoSizes[outcome.pages[0].resolution] + ".", count);
    } else if (outcome.status === "unavailable") {
      result("Camera offline", "Camera 2 unavailable", "Clear the offline option or select Left only, then retry.", 0, true);
    } else {
      result("Stopped", "Run stopped", "No pages counted. Run again when ready.");
      log("Stopped before completion.");
    }
  } catch (error) {
    result("Error", "Preview interrupted", error.message, 0, true);
    log(error.message);
  } finally {
    controller = null;
    $("settings").disabled = $("reset").disabled = false;
    $("run").textContent = "▶  Run preview";
    $("run").classList.remove("stop");
  }
}

$("settings").addEventListener("input", () => {
  if (controller) return;
  prepare();
  result("Ready", "Ready for a test run", "Press Run preview to try the new settings.");
});
$("reset").addEventListener("click", reset);
$("run").addEventListener("click", runOrStop);
reset();
