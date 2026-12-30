export type LooseTable = { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown>; Relationships: [] };
export type Database = {
  public: {
    Tables: Record<string, LooseTable>;
    Views: Record<string, never>;
    Functions: {
      admin_update_profile: { Args: { target_id: string; p_first_name: string; p_last_name: string; p_class_id: string | null; p_subject: string | null; p_is_active: boolean }; Returns: undefined };
      consume_activation_attempt: { Args: { p_fingerprint: string }; Returns: boolean };
      claim_teacher_activation: { Args: { p_matricule: string }; Returns: { teacher_user_id: string; teacher_email: string; claim_at: string }[] };
      release_teacher_activation: { Args: { p_user_id: string; p_claim_at: string }; Returns: undefined };
      save_reading_progress: { Args: { eid: string; section_position: number; responses: Record<string, number> }; Returns: undefined };
      start_essay_attempt: { Args: { eid: string }; Returns: string };
      submit_essay_attempt: { Args: { eid: string }; Returns: undefined };
      expire_essay_attempt: { Args: { eid: string }; Returns: undefined };
      start_exam_attempt: { Args: { sid: string }; Returns: string };
      save_exam_answer: { Args: { aid: string; qid: string; answer_index: number }; Returns: undefined };
      submit_exam_attempt: { Args: { aid: string }; Returns: undefined };
      grade_assignment_submission: { Args: { p_submission_id: string; p_rubric_scores: Record<string, number>; p_feedback?: string }; Returns: number };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
