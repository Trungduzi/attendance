import axiosInstance from "./axios";

export async function streamReply(path: string, message: string, signal: AbortSignal, emit: (part: string) => void) {
  const options = { silent: true, signal, timeout: 120000 };
  let stream: ReadableStream<Uint8Array>;
  try {
    const response = await axiosInstance.post<ReadableStream<Uint8Array>>(
      path + "/stream", { message }, { ...options, adapter: "fetch", responseType: "stream" },
    );
    stream = response.data;
  } catch (error) {
    // Older servers only expose /chat. Never retry after receiving a partial answer.
    const status = (error as { status?: number }).status;
    if (status !== 404 && status !== 405) throw error;
    const { data } = await axiosInstance.post<{ reply: string }>(path, { message }, options);
    emit(data.reply);
    return;
  }

  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error("Incomplete assistant response");
      const lines = (pending + value).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.done === true) return;
        if (typeof event.text !== "string") throw new Error("Invalid assistant response");
        if (event.text) emit(event.text);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
