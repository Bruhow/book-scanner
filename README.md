# Book Scanner

**Try a two-camera book scan in your browser, without a Raspberry Pi or cameras.**

A missed page can be hard to spot when you're digitizing a whole book. If one camera drops out, should the scanner count the spread as complete? This preview lets you reproduce that failure, see what gets counted, and retry the same spread.

Book Scanner is a project to build a Raspberry Pi–based scanner for bound books. The goal is to give people preserving books and local records a way to adapt the capture process to their own equipment. The first public version is an **offline simulator** of the capture sequence. It creates no photographs, sends no device commands, and saves no scans.

## Run the preview

1. [Download the project ZIP](https://github.com/Bruhow/book-scanner/archive/refs/heads/main.zip) and extract it.
2. Open `index.html` from the extracted folder in a current desktop browser. Keep the JavaScript and CSS files alongside it.
3. Choose **Run preview**. Watch the four steps and check the run log. The default setting should count two simulated pages.

No installation, sign-in, or server is required. The log shows elapsed time in your browser. The short pauses that highlight each step are for demonstration only.

## Try a missed page

Choose **Both pages**, enable **Simulate camera 2 going offline**, and run again. The preview should report zero pages and turn off the simulated lighting. Clear the checkbox and retry to complete the spread.

| Test | Expected result for that run |
| --- | --- |
| Both cameras available, both pages selected | Two pages |
| Camera 2 offline, both pages selected | Zero pages and a retry message |
| Camera 2 offline, left only selected | One left page |
| Five-second wait, then Stop during the wait | Zero pages and no later capture event |

The counter shows the most recent run. Resolution is a setting on the simulated request. Lighting is recorded in the log. Neither setting generates image data.

## How it works

The preview adapts four types of nodes from the scanner controller. A start event activates lighting, waits for the selected settling time, and requests one or both cameras. The interface labels the left and right cameras 1 and 2. The code uses IDs 0 and 1.

```mermaid
flowchart TD
  A["Run preview"] --> B["Light the spread"]
  B --> C["Wait for pages to settle"]
  C --> D{"All selected cameras available?"}
  D -->|Yes| E["Count selected pages"]
  D -->|No| F["Count zero and offer retry"]
  C -->|Stop| G["Cancel pending capture"]
  E --> H["Lights off"]
  F --> H
  G --> H
```

- [workflow.js](workflow.js) builds the event sequence, validates settings, and cancels pending work when Stop is pressed.
- [preview.js](preview.js) connects the controls and event log to the simulator.
- [index.html](index.html) and [preview.css](preview.css) provide the interface.
- [Workflow tests](tests/workflow.test.js) cover camera selection, lost connections, cancellation, and invalid settings.

## Run the tests

With a recent version of Node.js, run this command from the extracted project folder. No packages are needed.

```sh
node --test tests/workflow.test.js
```

## Scope and contributions

The wider project explores high-resolution capture, camera focus, lighting, and page handling. This repository currently covers the simulated capture workflow. Hardware drivers, motion control, and automated page turning are outside this release.

Feedback is especially useful on missing pages, interrupted scans, and repeatable test cases. [Open an issue](https://github.com/Bruhow/book-scanner/issues/new) with the browser, settings, steps to reproduce, and the result you expected. Please leave out private scans and device credentials.

[MIT license](LICENSE)
