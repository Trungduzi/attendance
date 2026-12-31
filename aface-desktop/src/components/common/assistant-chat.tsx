import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Bot, FileSpreadsheet, LoaderCircle, MessageCircle, Paperclip, Send, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { streamReply } from "@/services/api/assistant-stream";
import axiosInstance from "@/services/api/axios";
import { Button } from "@/components/ui/button";

type Row = { rowNum: number; mssv: string; name: string; className: string; courseYear: string; email: string; valid: boolean; errors: string[] };
type Preview = { totalRows: number; validRows: number; errorRows: number; preview: Row[] };
type Message = { role: "user" | "assistant"; text: string };

export default function AssistantChat({ role }: { role: "ADMIN" | "TEACHER" }) {
  const isAdmin = role === "ADMIN";
  const messageId = `${role.toLowerCase()}-ai-message`;
  const location = useLocation();
  const [open, setOpen] = useState(() => isAdmin && location.pathname === "/admin/assistant");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<Message[]>([{ role: "assistant", text: isAdmin
    ? "Xin chào! Tôi có thể tìm sinh viên theo MSSV và giúp anh kiểm tra file Excel sinh viên."
    : "Chào thầy/cô! Tôi có thể hỗ trợ giải đáp và tra cứu sinh viên theo MSSV trong các lớp thầy/cô phụ trách." }]);
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const conversation = conversationRef.current;
    if (open && conversation) conversation.scrollTop = conversation.scrollHeight;
  }, [open, messages, preview, busy]);
  const append = (role: Message["role"], text: string) => setMessages((old) => [...old, { role, text }]);
  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput(""); append("user", text); setBusy(true);
    const controller = new AbortController();
    active.current = controller;
    const path = `/${isAdmin ? "admin" : "teacher"}/assistant/chat`;
    let answer = "";
    try {
      await streamReply(path, text, controller.signal, (part) => {
        const first = !answer;
        answer += part;
        const reply: Message = { role: "assistant", text: answer };
        setMessages((old) => [...(first ? old : old.slice(0, -1)), reply]);
      });
    } catch {
      if (!controller.signal.aborted) append("assistant", answer
        ? "Phản hồi bị gián đoạn. Vui lòng thử lại."
        : "Chưa kết nối được trợ lý AI. Vui lòng thử lại sau.");
    } finally {
      active.current = null;
      setBusy(false);
    }
  }
  async function upload(selected: File) {
    if (!isAdmin || busy) return;
    setFile(selected); setPreview(null); setBusy(true); append("user", `Kiểm tra file ${selected.name}`);
    try {
      const form = new FormData(); form.append("file", selected);
      const { data } = await axiosInstance.post<Preview>("/admin/students/import", form, { headers: { "Content-Type": "multipart/form-data" }, silent: true });
      setPreview(data);
      append("assistant", `Đã kiểm tra ${data.totalRows} dòng: ${data.validRows} hợp lệ, ${data.errorRows} lỗi. Xem chi tiết bên dưới trước khi xác nhận nhập.`);
    } catch { append("assistant", "Không đọc được file. Hãy kiểm tra định dạng và thử lại."); }
    finally { setBusy(false); }
  }
  async function confirm() {
    if (!isAdmin || !preview || !file || busy) return;
    setBusy(true);
    const rows = preview.preview.filter((row) => row.valid).map(({ mssv, name, className, courseYear, email }) => ({ mssv, name, className, courseYear, email }));
    try {
      const { data } = await axiosInstance.post<{ created: number; updated: number }>("/admin/students/import/confirm", { rows }, { headers: { "X-Filename": file.name }, silent: true });
      append("assistant", `Đã nhập: tạo ${data.created}, cập nhật ${data.updated} sinh viên.`); setPreview(null); setFile(null);
    } catch { append("assistant", "Không nhập được dữ liệu. Hãy kiểm tra và thử lại."); }
    finally { setBusy(false); }
  }
  return (
    <Dialog.Root modal={false} open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-40 h-14 gap-2 rounded-full px-5 shadow-lg sm:bottom-6 sm:right-6" aria-label={open ? "Đóng Hỏi AI" : "Mở Hỏi AI"}>
          {open ? <X aria-hidden="true" className="size-5" /> : <MessageCircle aria-hidden="true" className="size-5" />}
          <span>Hỏi AI</span>
          {busy && <LoaderCircle aria-label="Đang xử lý" className="size-4 motion-safe:animate-spin" />}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-40 flex h-[min(620px,calc(100dvh-7rem-env(safe-area-inset-bottom)))] w-[calc(100vw-2rem)] max-w-[420px] flex-col overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-2xl outline-none transition-none sm:bottom-24 sm:right-6 motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:slide-in-from-bottom-2 motion-safe:duration-200"
          onOpenAutoFocus={(event) => { event.preventDefault(); inputRef.current?.focus({ preventScroll: true }); }}
          onPointerDownOutside={(event) => event.preventDefault()}
        >
          <header className="flex shrink-0 items-center gap-3 border-b bg-muted/50 px-4 py-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Bot aria-hidden="true" className="size-6" /></span>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="font-semibold">Hỏi AI</Dialog.Title>
              <Dialog.Description className="mt-0.5 text-xs leading-5 text-muted-foreground">{isAdmin ? "Tra cứu sinh viên · Hỗ trợ nhập Excel" : "Trợ lý giảng viên · Tra cứu sinh viên"}</Dialog.Description>
            </div>
            <Dialog.Close asChild><Button variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Đóng hộp chat"><X aria-hidden="true" className="size-5" /></Button></Dialog.Close>
          </header>
          <div ref={conversationRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
            <div role="log" aria-label="Nội dung trò chuyện" aria-live="polite" aria-relevant="additions text" className="space-y-4">
              {messages.map((message, i) => (
                <div key={i} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[92%] rounded-2xl px-3.5 py-3 ${message.role === "user" ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted"}`}>
                    <p className="mb-1 text-xs font-semibold">{message.role === "user" ? "Bạn" : "Trợ lý AI"}</p>
                    <p className="whitespace-pre-wrap break-words text-sm leading-6 [overflow-wrap:anywhere]">{message.text}</p>
                  </div>
                </div>
              ))}
            </div>
            {busy && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />Đang xử lý…</p>}
            {isAdmin && preview && (
              <section className="space-y-3 rounded-xl border bg-background p-3" aria-label="Xem trước danh sách sinh viên">
                <h3 className="flex items-start gap-2 text-sm font-semibold"><FileSpreadsheet aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span className="break-all">{file?.name}</span></h3>
                <p className="text-xs leading-5 text-muted-foreground">Tổng {preview.totalRows} · Hợp lệ {preview.validRows} · Lỗi {preview.errorRows}</p>
                <ul className="divide-y rounded-lg border bg-card px-3">
                  {preview.preview.map((row) => (
                    <li key={row.rowNum} className="space-y-1 py-3 text-xs leading-5 [overflow-wrap:anywhere]">
                      <p className="font-semibold">Dòng {row.rowNum} · {row.mssv || "Thiếu MSSV"} · {row.name || "Thiếu họ tên"}</p>
                      <p className="text-muted-foreground">Lớp: {row.className || "—"} · Khóa: {row.courseYear || "—"}</p>
                      {row.email && <p className="text-muted-foreground">{row.email}</p>}
                      <p className={row.valid ? "text-emerald-700" : "text-destructive"}>{row.valid ? "Hợp lệ" : row.errors.join(", ")}</p>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2">
                  <Button className="min-h-11 flex-1" disabled={busy || preview.validRows === 0} onClick={() => void confirm()}>Nhập {preview.validRows} dòng hợp lệ</Button>
                  <Button className="min-h-11" variant="outline" disabled={busy} onClick={() => { setPreview(null); setFile(null); }}>Hủy</Button>
                </div>
              </section>
            )}
          </div>
          <form className="shrink-0 space-y-2 border-t bg-card p-3 sm:p-4" onSubmit={(event) => { event.preventDefault(); void send(); }}>
            <label htmlFor={messageId} className="sr-only">Tin nhắn cho trợ lý AI</label>
            <textarea ref={inputRef} id={messageId} rows={2} value={input} onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }}
              className="block w-full resize-none rounded-xl border bg-background px-3 py-2.5 text-base leading-6 placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm"
              placeholder="Nhập câu hỏi hoặc mã số sinh viên…" maxLength={4000} />
            <div className="flex items-center justify-between gap-2">
              {isAdmin ? <><input ref={fileRef} type="file" accept=".xlsx,.xls" className="hidden" aria-label="Chọn file Excel sinh viên" disabled={busy}
                onChange={(event) => { const selected = event.target.files?.[0]; event.target.value = ""; if (selected) void upload(selected); }} />
              <Button type="button" variant="ghost" className="min-h-11 gap-2 px-2 text-muted-foreground" disabled={busy} onClick={() => fileRef.current?.click()}><Paperclip aria-hidden="true" className="size-4" />Đính kèm Excel</Button></> : <p className="max-w-48 text-xs leading-5 text-muted-foreground">Tra cứu trong các lớp thầy/cô phụ trách.</p>}
              <Button type="submit" className="min-h-11 gap-2 px-4" disabled={busy || !input.trim()}><Send aria-hidden="true" className="size-4" />Gửi</Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
