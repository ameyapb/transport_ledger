import { describe, expect, it, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useLocalStorageState } from "./use-local-storage-state";

const TEST_KEY = "test-local-storage-state-key";

describe("useLocalStorageState", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns the default value when localStorage is empty", () => {
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a", "b"]));
    expect(result.current[0]).toEqual(["a", "b"]);
  });

  it("reads a previously stored value instead of the default", () => {
    window.localStorage.setItem(TEST_KEY, JSON.stringify(["x"]));
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a", "b"]));
    expect(result.current[0]).toEqual(["x"]);
  });

  it("returns the default value on the first render even when a stored value exists, to match SSR output and avoid a hydration mismatch", () => {
    window.localStorage.setItem(TEST_KEY, JSON.stringify(["x"]));

    let firstRenderValue: string[] | undefined;
    renderHook(() => {
      const [value] = useLocalStorageState(TEST_KEY, ["a", "b"]);
      if (firstRenderValue === undefined) firstRenderValue = value;
      return value;
    });

    expect(firstRenderValue).toEqual(["a", "b"]);
  });

  it("persists updates to localStorage and re-renders with the new value", () => {
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a"]));

    act(() => {
      result.current[1](["a", "b", "c"]);
    });

    expect(result.current[0]).toEqual(["a", "b", "c"]);
    expect(JSON.parse(window.localStorage.getItem(TEST_KEY)!)).toEqual(["a", "b", "c"]);
  });

  it("supports a functional updater like useState", () => {
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a"]));

    act(() => {
      result.current[1]((current) => [...current, "b"]);
    });

    expect(result.current[0]).toEqual(["a", "b"]);
  });

  it("falls back to the default value when the stored value is malformed JSON", () => {
    window.localStorage.setItem(TEST_KEY, "{not-json");
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a"]));
    expect(result.current[0]).toEqual(["a"]);
  });
});
