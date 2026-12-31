import { type Root, createRoot } from "react-dom/client";

import Loader from "@/components/ui/loader";

class LoaderService {
  private container: HTMLElement = document.createElement("div");
  private root: Root;
  private count: number = 0;

  constructor() {
    document.body.appendChild(this.container);
    this.root = createRoot(this.container);
  }

  show() {
    this.count += 1;
    this.root.render(<Loader />);
  }

  hide() {
    this.count -= 1;
    if (this.count <= 0) {
      this.count = 0;
      this.root.render(null);
    }
  }
}

export default new LoaderService();
