/** A training system from the coach's library (6'lı set, piramit, A-B-A ...): the principle and its steps in order. */
export interface TrainingSystem {
  id: string
  name: string
  principle: string
  steps: string[]
}

export interface SaveTrainingSystemInput {
  name: string
  principle: string
  steps: string[]
}

export const MAX_SYSTEM_STEPS = 12
