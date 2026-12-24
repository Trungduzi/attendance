/** @jest-environment jsdom */
import { act, createElement, createRef } from "react";
import { createRoot } from "react-dom/client";
import type Webcam from "react-webcam";
import { AutoFaceCamera } from "./auto-face-camera";

jest.mock("./student.css", () => ({}));
jest.mock("react-webcam", () => {
  const React = jest.requireActual("react");
  return React.forwardRef(({ onLoadedData }: { onLoadedData: () => void }, ref: unknown) =>
    React.createElement("video", { onLoadedData, ref })
  );
});
jest.mock("@mediapipe/tasks-vision", () => ({
  FilesetResolver: { forVisionTasks: async () => ({}) },
  FaceLandmarker: { createFromOptions: async () => ({ close() {} }) }
}));

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

test("keeps the preview across verification and retry, then times out and allows reopening", () => {
  jest.useFakeTimers();
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const cameraRef = createRef<Webcam>();
  const onVideo = jest.fn();
  const render = (ticket: string, submitting = false, failed = false) =>
    act(() => root.render(createElement(AutoFaceCamera, {
      cameraRef, onVideo, ticket, submitting, failed, enabled: true, blockedReason: ""
    })));
  try {
    render("first", true);
    const first = container.querySelector("video")!;
    expect(first).not.toBeNull();
    act(() => { first.dispatchEvent(new Event("loadeddata")); });
    render("first", false, true);
    expect(container.querySelector("video")).toBe(first);
    act(() => { jest.advanceTimersByTime(10000); });
    render("second", true);
    expect(container.querySelector("video")).toBe(first);
    act(() => { jest.advanceTimersByTime(19000); });
    expect(container.querySelector("video")).toBe(first);
    act(() => { jest.advanceTimersByTime(1000); });
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector("button")).toBeNull();
    render("third");
    const next = container.querySelector("video")!;
    expect(next).not.toBeNull();
    expect(next).not.toBe(first);
    expect(onVideo).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    container.remove();
    jest.useRealTimers();
  }
});
