import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CortexConversation,
  CortexMemory,
  CortexMemoryStore,
  CortexMessage,
  CortexMode,
  CortexRole,
  CortexStorage,
} from "../core";
import type {
  CortexKnowledgeStorage,
  KnowledgeDocument,
  KnowledgeFeedback,
  KnowledgeRule,
  KnowledgeSource,
} from "../intelligence";
import { CortexRuntimeError } from "./errors";

type Row = Record<string, unknown>;

function storageFailure(operation: string): CortexRuntimeError {
  return new CortexRuntimeError(
    "PERSISTENCE_ERROR",
    503,
    `CORTEX could not ${operation} its persistent workspace. Please retry shortly.`
  );
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === "string")
    : [];
}

function normaliseMemoryContent(content: string): string {
  return content.toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
}

function memoryKey(memory: CortexMemory): string | undefined {
  const tagged = memory.tags?.find((tag) => tag.startsWith("key:"));
  return tagged ? tagged.slice(4).trim().toLowerCase() : undefined;
}

/**
 * Session-scoped persistent conversation storage.
 *
 * Every query filters by the verified user id and the database independently
 * enforces ownership through row-level security. No service-role key is used.
 */
export class SupabaseCortexStorage implements CortexStorage {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string
  ) {}

  private mapMessage(row: Row): CortexMessage {
    return {
      id: asString(row.id),
      conversationId: asString(row.conversation_id),
      role: asString(row.role, "assistant") as CortexRole,
      content: asString(row.content),
      createdAt: asString(row.created_at, new Date().toISOString()),
      toolCallId: asOptionalString(row.tool_call_id),
      metadata: asRecord(row.metadata),
    };
  }

  private async loadMessages(
    conversationIds: string[]
  ): Promise<Map<string, CortexMessage[]>> {
    const grouped = new Map<string, CortexMessage[]>();
    if (conversationIds.length === 0) return grouped;

    const { data, error } = await this.client
      .from("cortex_messages")
      .select("*")
      .eq("user_id", this.userId)
      .in("conversation_id", conversationIds)
      .order("position", { ascending: true });

    if (error) throw storageFailure("load conversations");

    for (const raw of (data ?? []) as Row[]) {
      const message = this.mapMessage(raw);
      const bucket = grouped.get(message.conversationId) ?? [];
      bucket.push(message);
      grouped.set(message.conversationId, bucket);
    }
    return grouped;
  }

  private mapConversation(row: Row, messages: CortexMessage[]): CortexConversation {
    return {
      id: asString(row.id),
      title: asString(row.title, "CORTEX conversation"),
      messages,
      createdAt: asString(row.created_at, new Date().toISOString()),
      updatedAt: asString(row.updated_at, new Date().toISOString()),
      mode: asString(row.mode, "GENERAL") as CortexMode,
      metadata: { ...asRecord(row.metadata), userId: this.userId },
    };
  }

  async getConversation(id: string): Promise<CortexConversation | undefined> {
    const { data, error } = await this.client
      .from("cortex_conversations")
      .select("*")
      .eq("user_id", this.userId)
      .eq("id", id)
      .maybeSingle();

    if (error) throw storageFailure("load the conversation");
    if (!data) return undefined;
    const messages = await this.loadMessages([id]);
    return this.mapConversation(data as Row, messages.get(id) ?? []);
  }

  async saveConversation(conversation: CortexConversation): Promise<void> {
    const now = new Date().toISOString();
    const { error: conversationError } = await this.client
      .from("cortex_conversations")
      .upsert(
        {
          id: conversation.id,
          user_id: this.userId,
          title: conversation.title,
          mode: conversation.mode,
          metadata: { ...conversation.metadata, userId: this.userId },
          created_at: conversation.createdAt || now,
          updated_at: conversation.updatedAt || now,
        },
        { onConflict: "id" }
      );
    if (conversationError) throw storageFailure("save the conversation");

    const messageIds = conversation.messages.map((message) => message.id);

    if (conversation.messages.length > 0) {
      const { error: upsertError } = await this.client
        .from("cortex_messages")
        .upsert(
          conversation.messages.map((message, index) => ({
            id: message.id,
            conversation_id: conversation.id,
            user_id: this.userId,
            role: message.role,
            content: message.content,
            tool_call_id: message.toolCallId ?? null,
            metadata: message.metadata ?? {},
            position: index,
            created_at: message.createdAt || now,
          })),
          { onConflict: "id" }
        );
      if (upsertError) throw storageFailure("save conversation messages");
    }

    let staleQuery = this.client
      .from("cortex_messages")
      .delete()
      .eq("user_id", this.userId)
      .eq("conversation_id", conversation.id);
    if (messageIds.length > 0) {
      staleQuery = staleQuery.not("id", "in", `(${messageIds.map((id) => `"${id.replace(/"/g, '')}"`).join(",")})`);
    }
    const { error: deleteError } = await staleQuery;
    if (deleteError) throw storageFailure("update conversation messages");
  }

  async listConversations(userId: string): Promise<CortexConversation[]> {
    if (userId !== this.userId) return [];
    const { data, error } = await this.client
      .from("cortex_conversations")
      .select("*")
      .eq("user_id", this.userId)
      .order("updated_at", { ascending: false });
    if (error) throw storageFailure("list conversations");

    const rows = (data ?? []) as Row[];
    const messages = await this.loadMessages(
      rows.map((row) => asString(row.id)).filter(Boolean)
    );
    return rows.map((row) => {
      const id = asString(row.id);
      return this.mapConversation(row, messages.get(id) ?? []);
    });
  }

  async deleteConversation(id: string): Promise<void> {
    const { error } = await this.client
      .from("cortex_conversations")
      .delete()
      .eq("user_id", this.userId)
      .eq("id", id);
    if (error) throw storageFailure("delete the conversation");
  }
}

/** Session-scoped persistent conversation memory. */
export class SupabaseCortexMemory implements CortexMemoryStore {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string
  ) {}

  private mapMemory(row: Row): CortexMemory {
    return {
      id: asString(row.id),
      content: asString(row.content),
      category: asString(row.category, "GENERAL") as CortexMemory["category"],
      importance: asNumber(row.importance, 1),
      createdAt: asString(row.created_at, new Date().toISOString()),
      updatedAt: asString(row.updated_at, new Date().toISOString()),
      tags: asStringArray(row.tags),
      source: asOptionalString(row.source),
      status: asString(row.status, "ACTIVE") === "SUPERSEDED" ? "SUPERSEDED" : "ACTIVE",
      supersededBy: asOptionalString(row.superseded_by),
    };
  }

  private toRow(memory: CortexMemory, now: string) {
    return {
      id: memory.id,
      user_id: this.userId,
      content: memory.content,
      category: memory.category,
      importance: memory.importance,
      tags: memory.tags ?? [],
      source: memory.source ?? null,
      status: memory.status ?? "ACTIVE",
      superseded_by: memory.supersededBy ?? null,
      created_at: memory.createdAt || now,
      updated_at: memory.updatedAt || now,
    };
  }

  private async activeMemories(): Promise<CortexMemory[]> {
    const { data, error } = await this.client
      .from("cortex_memories")
      .select("*")
      .eq("user_id", this.userId)
      .neq("status", "SUPERSEDED")
      .order("updated_at", { ascending: false });
    if (error) throw storageFailure("load memory");
    return ((data ?? []) as Row[]).map((row) => this.mapMemory(row));
  }

  async add(userId: string, memory: CortexMemory): Promise<void> {
    if (userId !== this.userId) return;
    const now = new Date().toISOString();
    const normalized = normaliseMemoryContent(memory.content);
    const current = await this.activeMemories();
    const existing = current.find(
      (item) => normaliseMemoryContent(item.content) === normalized
    );

    if (existing) {
      const updated: CortexMemory = {
        ...existing,
        content: memory.content,
        importance: Math.max(existing.importance, memory.importance),
        updatedAt: memory.updatedAt || now,
        source: memory.source ?? existing.source,
      };
      const { error } = await this.client
        .from("cortex_memories")
        .upsert(this.toRow(updated, now), { onConflict: "user_id,id" });
      if (error) throw storageFailure("update memory");
      return;
    }

    const key = memoryKey(memory);
    if (key) {
      for (const item of current) {
        if (memoryKey(item) !== key) continue;
        const { error } = await this.client
          .from("cortex_memories")
          .update({
            status: "SUPERSEDED",
            superseded_by: memory.id,
            updated_at: memory.updatedAt || now,
          })
          .eq("user_id", this.userId)
          .eq("id", item.id);
        if (error) throw storageFailure("update memory");
      }
    }

    const { error } = await this.client
      .from("cortex_memories")
      .upsert(
        this.toRow({ ...memory, status: memory.status ?? "ACTIVE" }, now),
        { onConflict: "user_id,id" }
      );
    if (error) throw storageFailure("save memory");
  }

  async list(userId: string): Promise<CortexMemory[]> {
    if (userId !== this.userId) return [];
    return this.activeMemories();
  }

  async search(userId: string, query: string, limit = 8): Promise<CortexMemory[]> {
    if (userId !== this.userId) return [];
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .map((term) => term.replace(/[^a-z0-9]/g, ""))
      .filter((term) => term.length > 1);

    return (await this.activeMemories())
      .map((memory) => {
        const content = memory.content.toLowerCase();
        const key = memoryKey(memory);
        const tagText = (memory.tags ?? []).join(" ").toLowerCase();
        const lexical = terms.filter(
          (term) => content.includes(term) || tagText.includes(term)
        ).length;
        const ageDays = Math.max(
          0,
          (Date.now() - new Date(memory.updatedAt).getTime()) / 86_400_000
        );
        const score =
          lexical * 2 +
          memory.importance * 0.25 +
          (key && memory.source ? 0.5 : 0) +
          Math.max(0, 1 - ageDays / 365) * 0.5;
        return { memory, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((item) => item.memory);
  }

  async delete(userId: string, memoryId: string): Promise<void> {
    if (userId !== this.userId) return;
    const { error } = await this.client
      .from("cortex_memories")
      .delete()
      .eq("user_id", this.userId)
      .eq("id", memoryId);
    if (error) throw storageFailure("delete memory");
  }

  async supersede(userId: string, memory: CortexMemory): Promise<void> {
    if (userId !== this.userId) return;
    const now = new Date().toISOString();
    const key = memoryKey(memory);
    if (key) {
      const current = await this.activeMemories();
      for (const item of current) {
        if (item.id === memory.id || memoryKey(item) !== key) continue;
        const { error } = await this.client
          .from("cortex_memories")
          .update({
            status: "SUPERSEDED",
            superseded_by: memory.id,
            updated_at: memory.updatedAt || now,
          })
          .eq("user_id", this.userId)
          .eq("id", item.id);
        if (error) throw storageFailure("update memory");
      }
    }
    const { error } = await this.client
      .from("cortex_memories")
      .upsert(this.toRow(memory, now), { onConflict: "user_id,id" });
    if (error) throw storageFailure("save memory");
  }
}

/** Session-scoped persistent knowledge storage. */
export class SupabaseKnowledgeStorage implements CortexKnowledgeStorage {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string
  ) {}

  private mapSource(row: Row): KnowledgeSource {
    return {
      id: asString(row.id),
      name: asString(row.name),
      baseUrl: asOptionalString(row.base_url),
      authority: asString(row.authority, "OTHER") as KnowledgeSource["authority"],
      categories: asStringArray(row.categories) as KnowledgeSource["categories"],
      jurisdiction: asString(row.jurisdiction, "NZ"),
      approved: Boolean(row.approved),
      accessMethod: asString(
        row.access_method,
        "MANUAL"
      ) as KnowledgeSource["accessMethod"],
      updateFrequencyDays: asNumber(row.update_frequency_days, 30),
      lastChecked: asOptionalString(row.last_checked),
      notes: asOptionalString(row.notes),
    };
  }

  private mapDocument(row: Row): KnowledgeDocument {
    return {
      id: asString(row.id),
      sourceId: asString(row.source_id),
      title: asString(row.title),
      url: asOptionalString(row.url),
      category: asString(row.category, "OTHER") as KnowledgeDocument["category"],
      jurisdiction: asString(row.jurisdiction, "NZ"),
      content: asString(row.content),
      contentHash: asString(row.content_hash),
      publishedAt: asOptionalString(row.published_at),
      retrievedAt: asString(row.retrieved_at, new Date().toISOString()),
      reviewAfter: asOptionalString(row.review_after),
      status: asString(row.status, "UNKNOWN") as KnowledgeDocument["status"],
      version: asOptionalString(row.version),
      metadata: asRecord(row.metadata),
    };
  }

  private mapRule(row: Row): KnowledgeRule {
    return {
      id: asString(row.id),
      documentId: asString(row.document_id),
      title: asString(row.title),
      ruleText: asString(row.rule_text),
      category: asString(row.category, "OTHER") as KnowledgeRule["category"],
      jurisdiction: asString(row.jurisdiction, "NZ"),
      status: asString(row.status, "UNKNOWN") as KnowledgeRule["status"],
      effectiveFrom: asOptionalString(row.effective_from),
      effectiveTo: asOptionalString(row.effective_to),
      sourceUrl: asOptionalString(row.source_url),
      reviewedAt: asOptionalString(row.reviewed_at),
      conditions: asStringArray(row.conditions),
      exceptions: asStringArray(row.exceptions),
      relatedRules: asStringArray(row.related_rules),
    };
  }

  private mapFeedback(row: Row): KnowledgeFeedback {
    return {
      id: asString(row.id),
      userId: this.userId,
      subjectId: asString(row.subject_id),
      type: asString(row.type, "CORRECTION") as KnowledgeFeedback["type"],
      explanation: asString(row.explanation),
      createdAt: asString(row.created_at, new Date().toISOString()),
      reviewed: Boolean(row.reviewed),
    };
  }

  async saveSource(source: KnowledgeSource): Promise<void> {
    const { error } = await this.client.from("cortex_knowledge_sources").upsert(
      {
        user_id: this.userId,
        id: source.id,
        name: source.name,
        base_url: source.baseUrl ?? null,
        authority: source.authority,
        categories: source.categories,
        jurisdiction: source.jurisdiction,
        approved: source.approved,
        access_method: source.accessMethod,
        update_frequency_days: source.updateFrequencyDays,
        last_checked: source.lastChecked ?? null,
        notes: source.notes ?? null,
      },
      { onConflict: "user_id,id" }
    );
    if (error) throw storageFailure("save the knowledge source");
  }

  async getSources(): Promise<KnowledgeSource[]> {
    const { data, error } = await this.client
      .from("cortex_knowledge_sources")
      .select("*")
      .eq("user_id", this.userId);
    if (error) throw storageFailure("load knowledge sources");
    return ((data ?? []) as Row[]).map((row) => this.mapSource(row));
  }

  async getSource(id: string): Promise<KnowledgeSource | undefined> {
    const { data, error } = await this.client
      .from("cortex_knowledge_sources")
      .select("*")
      .eq("user_id", this.userId)
      .eq("id", id)
      .maybeSingle();
    if (error) throw storageFailure("load the knowledge source");
    return data ? this.mapSource(data as Row) : undefined;
  }

  async saveDocument(document: KnowledgeDocument): Promise<void> {
    const { error } = await this.client.from("cortex_knowledge_documents").upsert(
      {
        user_id: this.userId,
        id: document.id,
        source_id: document.sourceId,
        title: document.title,
        url: document.url ?? null,
        category: document.category,
        jurisdiction: document.jurisdiction,
        content: document.content,
        content_hash: document.contentHash,
        published_at: document.publishedAt ?? null,
        retrieved_at: document.retrievedAt,
        review_after: document.reviewAfter ?? null,
        status: document.status,
        version: document.version ?? null,
        metadata: document.metadata ?? {},
      },
      { onConflict: "user_id,id" }
    );
    if (error) throw storageFailure("save the knowledge document");
  }

  async getDocuments(): Promise<KnowledgeDocument[]> {
    const { data, error } = await this.client
      .from("cortex_knowledge_documents")
      .select("*")
      .eq("user_id", this.userId);
    if (error) throw storageFailure("load knowledge documents");
    return ((data ?? []) as Row[]).map((row) => this.mapDocument(row));
  }

  async saveRule(rule: KnowledgeRule): Promise<void> {
    const { error } = await this.client.from("cortex_knowledge_rules").upsert(
      {
        user_id: this.userId,
        id: rule.id,
        document_id: rule.documentId,
        title: rule.title,
        rule_text: rule.ruleText,
        category: rule.category,
        jurisdiction: rule.jurisdiction,
        status: rule.status,
        effective_from: rule.effectiveFrom ?? null,
        effective_to: rule.effectiveTo ?? null,
        source_url: rule.sourceUrl ?? null,
        reviewed_at: rule.reviewedAt ?? null,
        conditions: rule.conditions ?? [],
        exceptions: rule.exceptions ?? [],
        related_rules: rule.relatedRules ?? [],
      },
      { onConflict: "user_id,id" }
    );
    if (error) throw storageFailure("save the knowledge rule");
  }

  async getRules(): Promise<KnowledgeRule[]> {
    const { data, error } = await this.client
      .from("cortex_knowledge_rules")
      .select("*")
      .eq("user_id", this.userId);
    if (error) throw storageFailure("load knowledge rules");
    return ((data ?? []) as Row[]).map((row) => this.mapRule(row));
  }

  async saveFeedback(feedback: KnowledgeFeedback): Promise<void> {
    if (feedback.userId !== this.userId) {
      throw storageFailure("save feedback");
    }
    const { error } = await this.client
      .from("cortex_knowledge_feedback")
      .upsert(
        {
          user_id: this.userId,
          id: feedback.id,
          subject_id: feedback.subjectId,
          type: feedback.type,
          explanation: feedback.explanation,
          created_at: feedback.createdAt,
          reviewed: feedback.reviewed,
        },
        { onConflict: "user_id,id" }
      );
    if (error) throw storageFailure("save feedback");
  }

  async getFeedback(): Promise<KnowledgeFeedback[]> {
    const { data, error } = await this.client
      .from("cortex_knowledge_feedback")
      .select("*")
      .eq("user_id", this.userId);
    if (error) throw storageFailure("load feedback");
    return ((data ?? []) as Row[]).map((row) => this.mapFeedback(row));
  }
}
