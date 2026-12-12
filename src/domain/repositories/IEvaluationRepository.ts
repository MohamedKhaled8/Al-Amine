import { AppError } from '../common/AppError';
import { Result } from '../common/Result';
import {
  Evaluation,
  EvaluationCriterion,
  EvaluationScore,
  EvaluationTemplate,
} from '../entities/Evaluation';
import { EvaluationPeriod, EvaluationTarget } from '../enums';

export interface CreateEvaluationInput {
  readonly templateId: string;
  readonly groupId?: string | null;
  readonly subjectId: string;
  readonly evaluatorId: string;
  readonly periodType: EvaluationPeriod;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly summaryNotes?: string | null;
}

export interface UpsertEvaluationScoreInput {
  readonly evaluationId: string;
  readonly criterionId: string;
  readonly score: number;
  readonly notes?: string | null;
}

export interface IEvaluationRepository {
  listTemplates(
    targetRole?: EvaluationTarget,
  ): Promise<Result<readonly EvaluationTemplate[], AppError>>;
  listCriteriaByTemplate(
    templateId: string,
  ): Promise<Result<readonly EvaluationCriterion[], AppError>>;
  listEvaluationsBySubject(subjectId: string): Promise<Result<readonly Evaluation[], AppError>>;
  createEvaluation(input: CreateEvaluationInput): Promise<Result<Evaluation, AppError>>;
  listScoresByEvaluation(
    evaluationId: string,
  ): Promise<Result<readonly EvaluationScore[], AppError>>;
  upsertScore(input: UpsertEvaluationScoreInput): Promise<Result<EvaluationScore, AppError>>;
}
