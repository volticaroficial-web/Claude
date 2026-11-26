import { useEffect, useState } from "react";

const KEY = "voltcar_embed";

export function useEmbedMode(): boolean {
  const [embed, setEmbed] = useState(false);
  useEffect(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get("embed") === "1";
      if (fromUrl) window.sessionStorage.setItem(KEY, "1");
      setEmbed(fromUrl || window.sessionStorage.getItem(KEY) === "1");
    } catch {
      setEmbed(false);
    }
  }, []);
  return embed;
}

export function embedLink(path: string, embed: boolean): string {
  if (!embed) return path;
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}embed=1`;
}
