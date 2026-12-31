import { utils, write } from "xlsx";

import { readRosterExcel } from "./roster-excel";

function workbook(rows: (string | number)[][], format?: string) {
  const book = utils.book_new();
  const sheet = utils.aoa_to_sheet(rows);
  if (format) sheet.A2.z = format;
  utils.book_append_sheet(book, sheet, "Sinh viên");
  const bytes: ArrayBuffer = write(book, { type: "array", bookType: "xlsx" });
  return new File([bytes], "roster.xlsx");
}

describe("class roster Excel", () => {
  test("reads the student template and preserves formatted codes", async () => {
    const file = workbook(
      [
        ["MSSV", "Ho ten", "Lop", "Khoa", "Email"],
        [42, " An ", "CT8", 2023, " mail@example.com "]
      ],
      "000000"
    );
    await expect(readRosterExcel(file, "HP01")).resolves.toEqual([
      { mssv: "000042", name: "An", className: "CT8", courseYear: "2023", email: "mail@example.com" }
    ]);
  });

  test("filters the enrollment template by course class and removes duplicates", async () => {
    const file = workbook([
      ["MSSV", "Lop HP"],
      ["SV001", " HP01 "],
      ["SV001", "HP01"],
      ["SV002", "HP02"]
    ]);
    await expect(readRosterExcel(file, "HP01")).resolves.toEqual([
      { mssv: "SV001", name: "", className: "", courseYear: "", email: "" }
    ]);
    await expect(readRosterExcel(file, "HP03")).rejects.toThrow("HP03");
  });

  test("accepts accented reordered headers and merges complementary duplicate rows", async () => {
    const file = workbook([
      ["Họ và tên", " Lớp hành chính ", "Khóa", "Mã số sinh viên", "Lớp học phần"],
      ["An", "", "", " 001 ", "HP01"],
      ["Bình", "CT8", "K1", "001", "HP02"],
      ["", "CT8", "K1", "001", "HP01"]
    ]);
    await expect(readRosterExcel(file, "HP01")).resolves.toEqual([
      { mssv: "001", name: "An", className: "CT8", courseYear: "K1", email: "" }
    ]);
  });

  test("rejects conflicting profiles for the same code with the row and field", async () => {
    const file = workbook([
      ["MSSV", "Họ tên"],
      ["SV001", "An"],
      ["SV001", "Bình"]
    ]);
    await expect(readRosterExcel(file, "HP01")).rejects.toThrow(/Dòng 3.*họ tên.*SV001/);
  });

  test("identifies the actual invalid row after blank rows", async () => {
    const file = workbook([["MSSV"], [], ["S V01"]]);
    await expect(readRosterExcel(file, "HP01")).rejects.toThrow(/Dòng 3.*MSSV/);
    await expect(readRosterExcel(workbook([["Họ tên"], ["An"]]), "HP01")).rejects.toThrow("Thiếu cột MSSV");
  });

  test("applies the 1000 limit to distinct student codes", async () => {
    const rows = [["MSSV"], ...Array.from({ length: 1000 }, (_, i) => ["SV" + i]), ["SV0"]];
    await expect(readRosterExcel(workbook(rows), "HP01")).resolves.toHaveLength(1000);
    await expect(readRosterExcel(workbook([...rows, ["SV1000"]]), "HP01")).rejects.toThrow("1.000");
  });
});
