export enum ImportType {
  STUDENT = "STUDENT",
  TIMETABLE = "TIMETABLE"
}

export const ImportTypeLabel: Record<ImportType, string> = {
  [ImportType.STUDENT]: "Sinh viên",
  [ImportType.TIMETABLE]: "Thời khóa biểu"
};

export enum ImportStatus {
  COMPLETED = "COMPLETED",
  ROLLED_BACK = "ROLLED_BACK"
}

export const ImportStatusLabel: Record<ImportStatus, string> = {
  [ImportStatus.COMPLETED]: "Hoàn thành",
  [ImportStatus.ROLLED_BACK]: "Đã rollback"
};

export enum ImportMappingValue {
  WILL_CREATE = "Sẽ tạo mới",
  EXISTS = "Đã tồn tại",
  WILL_CREATE_SCHEDULE = "Sẽ tạo lịch học",
  DASH = "-"
}

export const ImportMappingLabel: Record<string, string> = {
  "Sẽ tạo mới": "Sẽ tạo mới",
  "Đã tồn tại": "Đã tồn tại",
  "Sẽ tạo lịch học": "Sẽ tạo lịch học",
  "-": "-"
};
