import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatementOfBillsPrintView } from "./statement-of-bills-print-view";

describe("StatementOfBillsPrintView", () => {
  it("renders one header cell per column and one row per data row", () => {
    render(
      <StatementOfBillsPrintView
        rows={[{ bill_no: "IOCL-100" }, { bill_no: "IOCL-101" }]}
        columns={[{ key: "bill_no", label: "Bill No" }]}
      />,
    );

    expect(screen.getByText("Bill No")).toBeInTheDocument();
    expect(screen.getByText("IOCL-100")).toBeInTheDocument();
    expect(screen.getByText("IOCL-101")).toBeInTheDocument();
  });
});
