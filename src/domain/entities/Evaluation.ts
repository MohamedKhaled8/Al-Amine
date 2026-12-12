import { EvaluationPeriod, EvaluationTarget } from '../enums';

export interface EvaluationTemplate {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly periodType: EvaluationPeriod;
  readonly targetRole: EvaluationTarget;
  readonly isActive: boolean;
  readonly createdBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface EvaluationCriterion {
  readonly id: string;
  readonly templateId: string;
  readonly title: string;
  readonly description: string | null;
  readonly maxScore: number;
  readonly weight: number;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface Evaluation {
  readonly id: string;
  readonly templateId: string;
  readonly groupId: string | null;
  readonly subjectId: string;
  readonly evaluatorId: string;
  readonly periodType: EvaluationPeriod;
  readonly periodStart: string;
  readonly periodEnd: string;
  readonly totalScore: number;
  readonly maxPossibleScore: number;
  readonly summaryNotes: string | null;
  readonly isPublished: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface EvaluationScore {
  readonly id: string;
  readonly evaluationId: string;
  readonly criterionId: string;
  readonly score: number;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}
