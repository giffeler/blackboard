import { ChalkWriter } from "../src/index.js";
import type { ResizeMode } from "../src/index.js";
import { readConstrainedNumber } from "./formValues.js";

const board = document.querySelector<HTMLElement>("#board");
const form = document.querySelector<HTMLFormElement>("#controls");
const clearButton = document.querySelector<HTMLButtonElement>("#clear");
const status = document.querySelector<HTMLElement>("#status");

if (!board || !form || !clearButton || !status) {
  throw new Error("Demo markup is missing required elements.");
}
const statusElement = status;

const writer = new ChalkWriter(board, getOptions());

form.addEventListener("submit", (event) => {
  event.preventDefault();

  try {
    const text = getText();
    writer.setOptions(getOptions());
    board.setAttribute("aria-label", text);
    clearStatus();
    writer.write(text).catch(showError);
  } catch (error) {
    showError(error);
  }
});

clearButton.addEventListener("click", () => {
  writer.clear();
  board.setAttribute("aria-label", "Empty blackboard.");
});

writer.write(getText()).catch(showError);

function getText(): string {
  return getTextArea("text").value;
}

function getOptions() {
  return {
    fontSize: readConstrainedNumber(getInput("fontSize")),
    lineHeight: 1.3,
    strokeWidth: readConstrainedNumber(getInput("strokeWidth")),
    color: getInput("color").value,
    speed: readConstrainedNumber(getInput("speed")),
    jitter: readConstrainedNumber(getInput("jitter")),
    resizeMode: getSelect("resizeMode").value as ResizeMode,
    seed: readConstrainedNumber(getInput("seed")),
  };
}

function getInput(id: string): HTMLInputElement {
  const input = document.getElementById(id);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`Missing input: ${id}`);
  }

  return input;
}

function getTextArea(id: string): HTMLTextAreaElement {
  const input = document.getElementById(id);
  if (!(input instanceof HTMLTextAreaElement)) {
    throw new Error(`Missing textarea: ${id}`);
  }

  return input;
}

function getSelect(id: string): HTMLSelectElement {
  const select = document.getElementById(id);
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error(`Missing select: ${id}`);
  }

  return select;
}

function clearStatus(): void {
  statusElement.textContent = "";
}

function showError(error: unknown): void {
  statusElement.textContent =
    error instanceof Error ? error.message : "An unexpected error occurred.";
}
