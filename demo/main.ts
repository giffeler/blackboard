import { ChalkWriter } from "../src";

const board = document.querySelector<HTMLElement>("#board");
const form = document.querySelector<HTMLFormElement>("#controls");
const clearButton = document.querySelector<HTMLButtonElement>("#clear");

if (!board || !form || !clearButton) {
  throw new Error("Demo markup is missing required elements.");
}

const writer = new ChalkWriter(board, getOptions());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  writer.setOptions(getOptions());
  void writer.write(getText());
});

clearButton.addEventListener("click", () => {
  writer.clear();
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
