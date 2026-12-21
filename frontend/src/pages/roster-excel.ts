export type RosterRow = {
  mssv: string;
  name: string;
  className: string;
  courseYear: string;
  email: string;
};

const profileFields = [
  ["name", "họ tên"],
  ["className", "lớp hành chính"],
  ["courseYear", "khóa"],
  ["email", "email"]
] as const;

function headerKey(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]/g, "");
}

export async function readRosterExcel(file: File, code: string): Promise<RosterRow[]> {
  if (file.size > 5_000_000) throw new Error("Tệp vượt quá 5 MB. Vui lòng chia nhỏ tệp.");
  const { read, utils } = await import("xlsx");
  let sheet;
  try {
    const book = read(await file.arrayBuffer(), { sheets: 0, sheetRows: 10_002 });
    sheet = book.Sheets[book.SheetNames[0]];
  } catch {
    throw new Error("Không đọc được tệp. Hãy lưu lại dưới dạng Excel (.xlsx hoặc .xls).");
  }
  if (!sheet?.["!ref"]) throw new Error("Trang tính đầu tiên trống. Hãy thêm cột MSSV và danh sách sinh viên.");
  const { s, e } = utils.decode_range(sheet["!ref"]);
  if (sheet["!fullref"] || e.r - s.r > 10_000) throw new Error("Tệp vượt quá 10.000 dòng. Vui lòng chia nhỏ tệp.");

  // Use the displayed text so that a numeric MSSV formatted as 000000 retains its leading zeros.
  const cell = (r: number, c: number) => {
    if (c < 0) return "";
    const value = sheet[utils.encode_cell({ r, c })];
    return value ? utils.format_cell(value).trim() : "";
  };
  const headers = Array.from({ length: e.c + 1 }, (_, c) => headerKey(cell(s.r, c)));
  const column = (...aliases: string[]) => headers.findIndex((key) => aliases.includes(key));
  const cols = {
    mssv: column("mssv", "masv", "masinhvien", "masosinhvien"),
    course: column("lophp", "malophp", "lophocphan", "malophocphan"),
    name: column("hoten", "hovaten", "tensinhvien", "hotensinhvien", "hovatensinhvien"),
    className: column("lop", "lophc", "lophanhchinh", "malophanhchinh"),
    courseYear: column("khoa", "khoahoc", "nienkhoa"),
    email: column("email", "thudientu", "diachiemail")
  };
  if (cols.mssv < 0) throw new Error("Thiếu cột MSSV ở dòng tiêu đề của trang tính đầu tiên.");

  const students = new Map<string, RosterRow>();
  for (let r = s.r + 1; r <= e.r; r++) {
    if (cols.course >= 0 && cell(r, cols.course) !== code.trim()) continue;
    const mssv = cell(r, cols.mssv);
    if (!mssv && cols.course < 0 && !profileFields.some(([key]) => cell(r, cols[key]))) continue;
    if (!/^[a-zA-Z0-9_-]{1,20}$/.test(mssv)) {
      throw new Error(
        `Dòng ${r + 1} có MSSV trống hoặc sai định dạng. Dùng 1–20 chữ cái, chữ số, dấu gạch ngang hoặc gạch dưới.`
      );
    }
    const student = students.get(mssv) ?? { mssv, name: "", className: "", courseYear: "", email: "" };
    for (const [key, label] of profileFields) {
      const value = cell(r, cols[key]);
      if (value && student[key] && value !== student[key]) {
        throw new Error(`Dòng ${r + 1} có ${label} khác với dòng trước của MSSV ${mssv}. Hãy kiểm tra lại tệp.`);
      }
      if (value) student[key] = value;
    }
    students.set(mssv, student);
    if (students.size > 1000) throw new Error("Mỗi lần chỉ được nhập tối đa 1.000 MSSV. Vui lòng chia nhỏ tệp.");
  }
  if (!students.size) throw new Error(`Không tìm thấy MSSV cho lớp ${code}. Hãy kiểm tra cột MSSV và mã lớp học phần.`);
  return [...students.values()];
}
