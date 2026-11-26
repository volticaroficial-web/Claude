/**
 * Share wrapper — usa plugin nativo no app e Web Share API no navegador.
 */
import { Share } from "@capacitor/share";
import { isNative } from "./platform";

export async function shareContent(opts: {
  title?: string;
  text?: string;
  url?: string;
}): Promise<void> {
  if (isNative()) {
    await Share.share({
      title: opts.title,
      text: opts.text,
      url: opts.url,
      dialogTitle: opts.title,
    });
    return;
  }
  if (typeof navigator !== "undefined" && navigator.share) {
    await navigator.share(opts);
    return;
  }
  if (opts.url && typeof navigator !== "undefined" && navigator.clipboard) {
    await navigator.clipboard.writeText(opts.url);
  }
}
