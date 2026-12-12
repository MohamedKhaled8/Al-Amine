import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import { LessonAttachment, MediaAsset } from '@domain/entities/MediaAsset';
import { MediaAssetType } from '@domain/enums';
import {
  CreateLessonAttachmentInput,
  IMediaRepository,
  RegisterMediaAssetInput,
} from '@domain/repositories/IMediaRepository';
import { Json, TableRow } from '@/types/database.types';
import { getSupabaseClient } from '../supabase/supabaseClient';
import { mapPostgrestError } from '../supabase/supabaseErrorMapper';

const mapMediaAssetRow = (row: TableRow<'media_assets'>): MediaAsset => ({
  id: row.id,
  assetType: row.asset_type as MediaAssetType,
  provider: row.provider,
  publicId: row.public_id,
  url: row.url,
  title: row.title,
  mimeType: row.mime_type,
  sizeBytes: row.size_bytes,
  durationSeconds: row.duration_seconds,
  metadata:
    row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {},
  uploadedBy: row.uploaded_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapAttachmentRow = (row: TableRow<'lesson_attachments'>): LessonAttachment => ({
  id: row.id,
  groupId: row.group_id,
  sessionId: row.session_id,
  mediaAssetId: row.media_asset_id,
  title: row.title,
  description: row.description,
  sortOrder: row.sort_order,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class SupabaseMediaRepository implements IMediaRepository {
  public async registerAsset(
    input: RegisterMediaAssetInput,
  ): Promise<Result<MediaAsset, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('media_assets')
      .insert({
        asset_type: input.assetType,
        provider: input.provider,
        public_id: input.publicId,
        url: input.url,
        title: input.title ?? null,
        mime_type: input.mimeType ?? null,
        size_bytes: input.sizeBytes ?? null,
        duration_seconds: input.durationSeconds ?? null,
        metadata: (input.metadata ?? {}) as Json,
        uploaded_by: input.uploadedBy ?? null,
      })
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapMediaAssetRow(data));
  }

  public async getAssetById(id: string): Promise<Result<MediaAsset, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('media_assets')
      .select('*')
      .eq('id', id)
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapMediaAssetRow(data));
  }

  public async listAttachmentsByGroup(
    groupId: string,
  ): Promise<Result<readonly LessonAttachment[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('lesson_attachments')
      .select('*')
      .eq('group_id', groupId)
      .order('sort_order', { ascending: true });

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapAttachmentRow));
  }

  public async attachToLesson(
    input: CreateLessonAttachmentInput,
  ): Promise<Result<LessonAttachment, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('lesson_attachments')
      .insert({
        group_id: input.groupId,
        session_id: input.sessionId ?? null,
        media_asset_id: input.mediaAssetId,
        title: input.title,
        description: input.description ?? null,
        sort_order: input.sortOrder ?? 0,
        created_by: input.createdBy ?? null,
      })
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapAttachmentRow(data));
  }
}
