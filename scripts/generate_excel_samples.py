from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Font, PatternFill


ROOT = Path(__file__).resolve().parents[1]
EXCEL = ROOT / "excel"
TEACHER_CODES = {
    "Nguyen Van A": "GV001",
    "Tran Thi B": "GV002",
}


def style_header(sheet):
    for cell in sheet[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="0F172A")
    sheet.freeze_panes = "A2"
    for column in sheet.columns:
        sheet.column_dimensions[column[0].column_letter].width = max(14, min(32, max(len(str(cell.value or "")) for cell in column) + 2))


def create_teachers():
    book = Workbook()
    sheet = book.active
    sheet.title = "Giang_vien"
    sheet.append(["Mã GV", "Họ tên", "Email"])
    for name, code in TEACHER_CODES.items():
        email = "nguyenvana@aface.local" if code == "GV001" else "tranthib@aface.local"
        sheet.append([code, name, email])
    style_header(sheet)
    book.save(EXCEL / "02_Giang_vien.xlsx")


def update_timetable():
    path = EXCEL / "03_Lich_hoc_theo_buoi.xlsx"
    book = load_workbook(path)
    sheet = book.active
    sheet.cell(1, 4).value = "Mã GV"
    for row in range(2, sheet.max_row + 1):
        old_name = str(sheet.cell(row, 4).value or "").strip()
        if old_name:
            sheet.cell(row, 4).value = TEACHER_CODES.get(old_name, old_name)
    style_header(sheet)
    book.save(path)


if __name__ == "__main__":
    create_teachers()
    update_timetable()
