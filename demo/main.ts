import { ChalkWriter } from "../src";
import type { ResizeMode } from "../src";

const board = document.querySelector<HTMLElement>("#board");
const form = document.querySelector<HTMLFormElement>("#controls");
const clearButton = document.querySelector<HTMLButtonElement>("#clear");

if (!board || !form || !clearButton) {
  throw new Error("Demo markup is missing required elements.");
}

const writer = new ChalkWriter(board, getOptions());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = getText();
  writer.setOptions(getOptions());
  board.setAttribute("aria-label", text);
  void writer.write(text);
});

clearButton.addEventListener("click", () => {
  writer.clear();
  board.setAttribute("aria-label", "Empty blackboard.");
});

void writer.write(getText());

function getText(): string {
  return getInput("text").value;
}

function getOptions() {
  return {
    fontSize: Number(getInput("fontSize").value),
    lineHeight: 1.3,
    strokeWidth: Number(getInput("strokeWidth").value),
    color: getInput("color").value,
    speed: Number(getInput("speed").value),
    jitter: Number(getInput("jitter").value),
    resizeMode: getSelect("resizeMode").value as ResizeMode,
    seed: Number(getInput("seed").value),
  };
}

function getInput(id: string): HTMLInputElement & HTMLTextAreaElement {
  const input = document.getElementById(id);
  if (!(input instanceof HTMLInputElement) && !(input instanceof HTMLTextAreaElement)) {
    throw new Error(`Missing input: ${id}`);
  }

  return input as HTMLInputElement & HTMLTextAreaElement;
}

function getSelect(id: string): HTMLSelectElement {
  const select = document.getElementById(id);
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error(`Missing select: ${id}`);
  }

  return select;
}
