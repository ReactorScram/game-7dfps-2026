import { invoke } from "@tauri-apps/api/core";

export function println(s: string) {
  invoke("println", { s: s });
}
