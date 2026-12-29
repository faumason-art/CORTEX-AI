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

function normaliseContent(content: string): string {
  return content.toLowerCase().replace(/\s+/g, " ").trim();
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

  private mapConversation(
    row: Row,
    messages: CortexMessage[]
  ): CortexConversation {
    const metadata = asRecord(row.metadata);
    return {
      id: asString(row.id),
      title: asString(row.title, "CORTEX conversation"),
      messages,
      createdAt: asString(row.created_at, new Date().toISOString()),
      updatedAt: asString(row.updated_at, new Date().toISOString()),
      mode: asString(row.mode, "GENERAL") as CortexMode,
      metadata: { ...metadata, userId: this.userId },
    };
  }

  async getConversation(
    id: string
  ): Promise<CortexConversation | undefined> {
    const { data, error } = await this.client
      .from("cortex_conversations")
      .select("*")
      .eq("user_id", this.userId)
      .eq("id", id)
      .maybeSingle();

    if (error) throw storageFailure("load the conversation");
    if (!data) return undefined;

    const messages = await this.loadMessages([id]);
    return this.mapConversation(
      data as Row,
      messages.get(id) ?? []
    );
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
          metadata: {
            ...conversation.metadata,
            userId: this.userId,
          },
          created_at: conversation.createdAt || now,
          updated_at: conversation.updatedAt || now,
        },
        { onConflict: "id" }
      );

    if (conversationError) throw storageFailure("save the conversation");

    const { error: deleteError } = await this.client
      .from("cortex_messages")
      .delete()
      .eq("user_id", this.userId)
      .eq("conversation_id", conversation.id);

    if (deleteError) throw storageFailure("update conversation messages");

    if (conversation.messages.length === 0) return;

    const messageRows = conversation.messages.map((message, index) => ({
      id: message.id,
      conversation_id: conversation.id,
      user_id: this.userId,
      role: message.role,
      content: message.content,
      tool_call_id: message.toolCallId ?? null,
      metadata: message.metadata ?? {},
      position: index,
      created_at: message.createdAt || now,
    }));

    const { error: insertError } = await this.client
      .from("cortex_messages")
      .insert(messageRows);

    if (insertError) throw storageFailure("save conversation messages");
  }

  async listConversations(
    userId: string
  ): Promise<CortexConversation[]> {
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
      status:
        asString(row.status, "ACTIVE") === "SUPERSEDED"
          ? "SUPERSEDED"
          : "ACTIVE",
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

  private async activeRows(): Promise<Row[]> {
    const { data, error } = await this.client
      .from("cortex_memories")
      .select("*")
      .eq("user_id", this.userId)
      .neq("status", "SUPERSEDED")
      .order("updated_at", { ascending: false });

    if (error) throw storageFailure("load memory");
    return (data ?? []) as Row[];
  }

  async add(userId: string, memory: CortexMemory): Promise<void> {
    if (userId !== this.userId) return;

    const now = new Date().toISOString();
    const existingRows = await this.activeRows();
    const existing = existingRows
      .map((row) => this.mapMemory(row))
      .find(
        (entry) =>
          normaliseContent(entry.content) === normaliseContent(memory.content)
      );

    if (existing) {
      const updated: CortexMemory = {
        ...existing,
        content: memory.content,
        importance: Math.max(existing.importance, memory.importance),
        updatedAt: now,
        tags: memory.tags ?? existing.tags,
        source: memory.source ?? existing.source,
      };
      const { error } = await this.client
        .from("cortex_memories")
        .upsert(this.toRow(updated, now), { onConflict: "id" });
      if (error) throw storageFailure("update memory");
      return;
    }

    const keyOf = (entry: CortexMemory): string => {
      const tag = entry.content
        .split(/\s+/)
        .filter((word) => word.length > 3)
        .slice(0, 4)
        .join(" ");
      return `${entry.category}:${normaliseContent(tag)}`;
    };
    const sameKey = existingRows
      .map((row) => this.mapMemory(row))
      .filter((entry) => keyOf(entry) === keyOf(memory));

    if (sameKey.length > 0) {
      for (const entry of sameKey) {
        const { error } = await this.client
          .from("cortex_memories")
          .update({
            status: "SUPERSEDED",
            superseded_by: memory.id,
            updated_at: now,
          })
          .eq("user_id", this.userId)
          .eq("id", entry.id);
        if (error) throw storageFailure("update memory");
      }
    }

    const { error } = await this.client
      .from("cortex_memories")
      .upsert(this.toRow(memory, now), { onConflict: "id" });
    if (error) throw storageFailure("save memory");
  }

  async list(userId: string): Promise<CortexMemory[]> {
    if (userId !== this.userId) return [];
    return (await this.activeRows()).map((row) => this.mapMemory(row));
  }

  async search(
    userId: string,
    query: string,
    limit = 8
  ): Promise<CortexMemory[]> {
    if (userId !== this.userId) return [];
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .map((term) => term.replace(/[^a-z0-9]/g, ""))
      .filter((term) => term.length > 1);

    return (await this.activeRows())
      .map((row) => this.mapMemory(row))
      .map((memory) => {
        const content = memory.content.toLowerCase();
        const key = `${memory.category}:${content}`;
        const overlap = terms.filter((term) => content.includes(term));
        const score =
          overlap.reduce((sum, term) => sum + term.length, 0) +
          memory.importance * 1.5 +
          (key.includes(terms[0] ?? "\u0000") ? 2 : 0);
        return { memory, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ memory }) => memory);
  }

  async delete(userId: string, id: string): Promise<void> {
    if (userId !== this.userId) return;
    const { error } = await this.client
      .from("cortex_memories")
      .delete()
      .eq("user_id", this.userId)
      .eq("id", id);
    if (error) throw storageFailure("delete memory");
  }

  async supersede(
    userId: string,
    id: string,
    supersededBy: string
  ): Promise<void> {
    if (userId !== this.userId) return;
    const { error } = await this.client
      .from("cortex_memories")
      .update({
        status: "SUPERSEDED",
        superseded_by: supersededBy,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", this.userId)
      .eq("id", id);
    if (error) throw storageFailure("update memory");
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
        "manual"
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
      url: asString(row.url),
      category: asString(row.category, "OTHER") as KnowledgeDocument["category"],
      jurisdiction: asString(row.jurisdiction, "NZ"),
      status: asString(row.status, "UNKNOWN") as KnowledgeDocument["status"],
      publishedAt: asOptionalString(row.published_at),
      retrievedAt: asString(row.retrieved_at, new Date().toISOString()),
      effectiveFrom: asOptionalString(row.effective_from),
      effectiveTo: asOptionalString(row.effective_to),
      summary: asString(row.summary),
      contentHash: asString(row.content_hash),
      extractedText: asOptionalString(row.extracted_text),
      metadata: asRecord(row.metadata),
      reviewedAt: asOptionalString(row.reviewed_at),
    };
  }

  private mapRule(row: Row): KnowledgeRule {
    return {
      id: asString(row.id),
      title: asString(row.title),
      statement: asString(row.statement),
      category: asString(row.category, "OTHER") as KnowledgeRule["category"],
      jurisdiction: asString(row.jurisdiction, "NZ"),
      authority: asString(row.authority, "OTHER") as KnowledgeRule["authority"],
      status: asString(row.status, "UNKNOWN") as KnowledgeRule["status"],
      sourceId: asOptionalString(row.source_id),
      sourceDocumentId: asOptionalString(row.source_document_id),
      effectiveFrom: asOptionalString(row.effective_from),
      effectiveTo: asOptionalString(row.effective_to),
      lastVerifiedAt: asOptionalString(row.last_verified_at),
      conditions: asRecord(row.conditions),
      confidence: asNumber(row.confidence, 0),
    };
  }

  private mapFeedback(row: Row): KnowledgeFeedback {
    return {
      id: asString(row.id),
      userId: this.userId,
      conversationId: asOptionalString(row.conversation_id),
      answerId: asOptionalString(row.answer_id),
      rating: asString(row.rating, "unrated") as KnowledgeFeedback["rating"],
      comment: asOptionalString(row.comment),
      corrections: asStringArray(row.corrections),
      sourceDocumentIds: asStringArray(row.source_document_ids),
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
        url: document.url,
        category: document.category,
        jurisdiction: document.jurisdiction,
        status: document.status,
        published_at: document.publishedAt ?? null,
        retrieved_at: document.retrievedAt,
        effective_from: document.effectiveFrom ?? null,
        effective_to: document.effectiveTo ?? null,
        summary: document.summary,
        content_hash: document.contentHash,
        extracted_text: document.extractedText ?? null,
        metadata: document.metadata ?? {},
        reviewed_at: document.reviewedAt ?? null,
      },
      { onConflict: "user_id,id" }
    );
    if (error) throw storageFailure("save the knowledge document");
  }

  async getDocument(id: string): Promise<KnowledgeDocument | undefined> {
    const { data, error } = await this.client
      .from("cortex_knowledge_documents")
      .select("*")
      .eq("user_id", this.userId)
      .eq("id", id)
      .maybeSingle();
    if (error) throw storageFailure("load the knowledge document");
    return data ? this.mapDocument(data as Row) : undefined;
  }

  async listDocuments(filter?: {
    sourceId?: string;
    category?: KnowledgeDocument["category"];
    status?: KnowledgeDocument["status"];
    jurisdiction?: string;
  }): Promise<KnowledgeDocument[]> {
    let query = this.client
      .from("cortex_knowledge_documents")
      .select("*")
      .eq("user_id", this.userId);
    if (filter?.sourceId) query = query.eq("source_id", filter.sourceId);
    if (filter?.category) query = query.eq("category", filter.category);
    if (filter?.status) query = query.eq("status", filter.status);
    if (filter?.jurisdiction) query = query.eq("jurisdiction", filter.jurisdiction);

    const { data, error } = await query;
    if (error) throw storageFailure("list knowledge documents");
    return ((data ?? []) as Row[]).map((row) => this.mapDocument(row));
  }

  async saveRule(rule: KnowledgeRule): Promise<void> {
    const { error } = await this.client.from("cortex_knowledge_rules").upsert(
      {
        user_id: this.userId,
        id: rule.id,
        title: rule.title,
        statement: rule.statement,
        category: rule.category,
        jurisdiction: rule.jurisdiction,
        authority: rule.authority,
        status: rule.status,
        source_id: rule.sourceId ?? null,
        source_document_id: rule.sourceDocumentId ?? null,
        effective_from: rule.effectiveFrom ?? null,
        effective_to: rule.effectiveTo ?? null,
        last_verified_at: rule.lastVerifiedAt ?? null,
        conditions: rule.conditions ?? {},
        confidence: rule.confidence,
      },
      { onConflict: "user_id,id" }
    );
    if (error) throw storageFailure("save the knowledge rule");
  }

  async getRule(id: string): Promise<KnowledgeRule | undefined> {
    const { data, error } = await this.client
      .from("cortex_knowledge_rules")
      .select("*")
      .eq("user_id", this.userId)
      .eq("id", id)
      .maybeSingle();
    if (error) throw storageFailure("load the knowledge rule");
    return data ? this.mapRule(data as Row) : undefined;
  }

  async listRules(filter?: {
    category?: KnowledgeRule["category"];
    jurisdiction?: string;
    status?: KnowledgeRule["status"];
  }): Promise<KnowledgeRule[]> {
    let query = this.client
      .from("cortex_knowledge_rules")
      .select("*")
      .eq("user_id", this.userId);
    if (filter?.category) query = query.eq("category", filter.category);
    if (filter?.jurisdiction) query = query.eq("jurisdiction", filter.jurisdiction);
    if (filter?.status) query = query.eq("status", filter.status);

    const { data, error } = await query;
    if (error) throw storageFailure("list knowledge rules");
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
          conversation_id: feedback.conversationId ?? null,
          answer_id: feedback.answerId ?? null,
          rating: feedback.rating,
          comment: feedback.comment ?? null,
          corrections: feedback.corrections ?? [],
          source_document_ids: feedback.sourceDocumentIds ?? [],
          created_at: feedback.createdAt,
          reviewed: feedback.reviewed,
        },
        { onConflict: "user_id,id" }
      );
    if (error) throw storageFailure("save feedback");
  }

  async listFeedback(filter?: {
    rating?: KnowledgeFeedback["rating"];
    reviewed?: boolean;
  }): Promise<KnowledgeFeedback[]> {
    let query = this.client
      .from("cortex_knowledge_feedback")
      .select("*")
      .eq("user_id", this.userId);
    if (filter?.rating) query = query.eq("rating", filter.rating);
    if (typeof filter?.reviewed === "boolean") {
      query = query.eq("reviewed", filter.reviewed);
    }
    const { data, error } = await query;
    if (error) throw storageFailure("list feedback");
    return ((data ?? []) as Row[]).map((row) => this.mapFeedback(row));
  }
}
