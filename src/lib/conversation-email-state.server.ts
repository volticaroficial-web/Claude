// Server-only: garante UM e-mail por conversa.
//
// A primeira mensagem de uma conversa dispara e-mail; as seguintes não.
// O controle é feito por chave única em public.conversation_email_state,
// então concorrência/reentrega não geram e-mail duplicado.

type MinimalAdmin = {
  from: (table: string) => {
    insert: (v: Record<string, unknown>) => PromiseLike<{ error?: { code?: string; message?: string } | null }>;
  };
};

export function conversationKey(parts: (string | number | null | undefined)[]): string {
  return parts.map((p) => String(p ?? "")).join(":").toLowerCase();
}

/** Retorna true apenas na PRIMEIRA vez para a chave informada. */
export async function claimFirstConversationEmail(
  admin: unknown,
  key: string,
): Promise<boolean> {
  try {
    const { error } = await (admin as MinimalAdmin)
      .from("conversation_email_state")
      .insert({ conversation_key: key });
    if (!error) return true;
    // 23505 = unique_violation → já houve e-mail nesta conversa
    if (error.code === "23505") return false;
    console.error("[conv-email] insert falhou:", error.message);
    return false;
  } catch (e) {
    console.error("[conv-email] exceção:", e);
    return false;
  }
}