import { AppError } from '@domain/common/AppError';
import { Result, err, ok } from '@domain/common/Result';
import {
  Evaluation,
  EvaluationCriterion,
  EvaluationScore,
  EvaluationTemplate,
} from '@domain/entities/Evaluation';
import { EvaluationPeriod, EvaluationTarget } from '@domain/enums';
import {
  CreateEvaluationInput,
  IEvaluationRepository,
  UpsertEvaluationScoreInput,
} from '@domain/repositories/IEvaluationRepository';
import { TableRow } from '@/types/database.types';
import { getSupabaseClient } from '../supabase/supabaseClient';
import { mapPostgrestError } from '../supabase/supabaseErrorMapper';

const mapTemplateRow = (row: TableRow<'evaluation_templates'>): EvaluationTemplate => ({
  id: row.id,
  title: row.title,
  description: row.description,
  periodType: row.period_type as EvaluationPeriod,
  targetRole: row.target_role as EvaluationTarget,
  isActive: row.is_active,
  createdBy: row.created_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapCriterionRow = (row: TableRow<'evaluation_criteria'>): EvaluationCriterion => ({
  id: row.id,
  templateId: row.template_id,
  title: row.title,
  description: row.description,
  maxScore: row.max_score,
  weight: row.weight,
  sortOrder: row.sort_order,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapEvaluationRow = (row: TableRow<'evaluations'>): Evaluation => ({
  id: row.id,
  templateId: row.template_id,
  groupId: row.group_id,
  subjectId: row.subject_id,
  evaluatorId: row.evaluator_id,
  periodType: row.period_type as EvaluationPeriod,
  periodStart: row.period_start,
  periodEnd: row.period_end,
  totalScore: row.total_score,
  maxPossibleScore: row.max_possible_score,
  summaryNotes: row.summary_notes,
  isPublished: row.is_published,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapScoreRow = (row: TableRow<'evaluation_scores'>): EvaluationScore => ({
  id: row.id,
  evaluationId: row.evaluation_id,
  criterionId: row.criterion_id,
  score: row.score,
  notes: row.notes,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export class SupabaseEvaluationRepository implements IEvaluationRepository {
  public async listTemplates(
    targetRole?: EvaluationTarget,
  ): Promise<Result<readonly EvaluationTemplate[], AppError>> {
    let query = getSupabaseClient()
      .from('evaluation_templates')
      .select('*')
      .eq('is_active', true);

    if (targetRole) query = query.eq('target_role', targetRole);

    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapTemplateRow));
  }

  public async listCriteriaByTemplate(
    templateId: string,
  ): Promise<Result<readonly EvaluationCriterion[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('evaluation_criteria')
      .select('*')
      .eq('template_id', templateId)
      .order('sort_order', { ascending: true });

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapCriterionRow));
  }

  public async listEvaluationsBySubject(
    subjectId: string,
  ): Promise<Result<readonly Evaluation[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('evaluations')
      .select('*')
      .eq('subject_id', subjectId)
      .order('period_start', { ascending: false });

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapEvaluationRow));
  }

  public async createEvaluation(
    input: CreateEvaluationInput,
  ): Promise<Result<Evaluation, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('evaluations')
      .insert({
        template_id: input.templateId,
        group_id: input.groupId ?? null,
        subject_id: input.subjectId,
        evaluator_id: input.evaluatorId,
        period_type: input.periodType,
        period_start: input.periodStart,
        period_end: input.periodEnd,
        summary_notes: input.summaryNotes ?? null,
      })
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapEvaluationRow(data));
  }

  public async listScoresByEvaluation(
    evaluationId: string,
  ): Promise<Result<readonly EvaluationScore[], AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('evaluation_scores')
      .select('*')
      .eq('evaluation_id', evaluationId);

    if (error) return err(mapPostgrestError(error));
    return ok(data.map(mapScoreRow));
  }

  public async upsertScore(
    input: UpsertEvaluationScoreInput,
  ): Promise<Result<EvaluationScore, AppError>> {
    const { data, error } = await getSupabaseClient()
      .from('evaluation_scores')
      .upsert(
        {
          evaluation_id: input.evaluationId,
          criterion_id: input.criterionId,
          score: input.score,
          notes: input.notes ?? null,
        },
        { onConflict: 'evaluation_id,criterion_id' },
      )
      .select('*')
      .single();

    if (error) return err(mapPostgrestError(error));
    return ok(mapScoreRow(data));
  }
}
