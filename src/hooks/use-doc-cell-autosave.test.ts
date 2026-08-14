import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const mockUpdateDocCellValue = vi.fn();
vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: (...args: unknown[]) => mockUpdateDocCellValue(...args),
}));

const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

describe("useDocCellAutosave", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockUpdateDocCellValue.mockReset();
    mockUpdateDocCellValue.mockResolvedValue({ success: true });
    mockToastError.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("updates local value immediately on change without saving yet", async () => {
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "fitness",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Fitness",
      }),
    );

    act(() => result.current.onChange("2027-01-01"));

    expect(result.current.value).toBe("2027-01-01");
    expect(mockUpdateDocCellValue).not.toHaveBeenCalled();
  });

  it("fires the save call once the debounce timer elapses", async () => {
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "fitness",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Fitness",
      }),
    );

    act(() => result.current.onChange("2027-01-01"));
    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    expect(mockUpdateDocCellValue).toHaveBeenCalledTimes(1);
    expect(mockUpdateDocCellValue).toHaveBeenCalledWith({
      rowId: "row-1",
      columnKey: "fitness",
      value: "2027-01-01",
    });
  });

  it("restarts the debounce timer on rapid successive keystrokes, saving only once", async () => {
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "fitness",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Fitness",
      }),
    );

    act(() => result.current.onChange("2"));
    act(() => vi.advanceTimersByTime(300));
    act(() => result.current.onChange("20"));
    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    expect(mockUpdateDocCellValue).toHaveBeenCalledTimes(1);
    expect(mockUpdateDocCellValue).toHaveBeenCalledWith({ rowId: "row-1", columnKey: "fitness", value: "20" });
  });

  it("commitNow saves immediately without waiting for the debounce timer", async () => {
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "regDate",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Reg. Date",
      }),
    );

    await act(async () => {
      result.current.commitNow("2020-01-01");
    });

    expect(mockUpdateDocCellValue).toHaveBeenCalledWith({
      rowId: "row-1",
      columnKey: "regDate",
      value: "2020-01-01",
    });
  });

  it("shows an error toast naming the row and column when the save fails", async () => {
    mockUpdateDocCellValue.mockResolvedValue({ success: false, error: "boom" });
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "fitness",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Fitness",
      }),
    );

    await act(async () => {
      result.current.commitNow("2027-01-01");
    });

    expect(result.current.status).toBe("error");
    expect(mockToastError).toHaveBeenCalledWith('Could not save "Fitness" for MH04KF8754');
  });
});
