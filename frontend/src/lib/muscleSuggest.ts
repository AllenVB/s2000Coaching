import type { Muscle, MuscleGroup } from '@/types/training'

export interface MuscleSet {
  primary: Muscle[]
  secondary: Muscle[]
}

/** What the server counts for an exercise without named muscles (backend `MuscleDefaults`). */
export function groupMuscles(group: MuscleGroup | null): MuscleSet {
  switch (group) {
    case 'GOGUS':
      return { primary: ['GOGUS'], secondary: ['ON_OMUZ', 'TRICEPS'] }
    case 'SIRT':
      return { primary: ['KANAT', 'TRAPEZ'], secondary: ['ARKA_OMUZ', 'BICEPS', 'BEL'] }
    case 'OMUZ':
      return { primary: ['ON_OMUZ', 'YAN_OMUZ', 'ARKA_OMUZ'], secondary: ['TRAPEZ', 'TRICEPS'] }
    case 'KOL':
      return { primary: ['BICEPS', 'TRICEPS'], secondary: ['ON_KOL'] }
    case 'BACAK':
      return { primary: ['ON_BACAK', 'ARKA_BACAK', 'KALCA'], secondary: ['IC_BACAK', 'BALDIR'] }
    case 'KARIN':
      return { primary: ['KARIN'], secondary: ['YAN_KARIN'] }
    default:
      return { primary: [], secondary: [] }
  }
}

/**
 * Exercise names to muscles, most specific first: "leg curl" before "curl", "romanian deadlift" before
 * "deadlift". Names are matched lower-cased, in Turkish and English.
 */
const RULES: { pattern: RegExp; primary: Muscle[]; secondary: Muscle[] }[] = [
  { pattern: /leg ?curl|hamstring|nordic|bacak bük/, primary: ['ARKA_BACAK'], secondary: [] },
  { pattern: /leg ?extension|quad|bacak aç/, primary: ['ON_BACAK'], secondary: [] },
  { pattern: /romanian|rdl|stiff|good ?morning/, primary: ['ARKA_BACAK', 'KALCA'], secondary: ['BEL'] },
  { pattern: /deadlift|ölü ?kaldırış/, primary: ['ARKA_BACAK', 'KALCA', 'BEL'], secondary: ['TRAPEZ', 'ON_BACAK', 'ON_KOL'] },
  { pattern: /hip ?thrust|glute|bridge|kalça|abduct/, primary: ['KALCA'], secondary: ['ARKA_BACAK'] },
  { pattern: /adduct|iç bacak/, primary: ['IC_BACAK'], secondary: [] },
  { pattern: /calf|baldır/, primary: ['BALDIR'], secondary: [] },
  { pattern: /squat|leg ?press|lunge|hack|step ?up|split|çömel/, primary: ['ON_BACAK', 'KALCA'], secondary: ['ARKA_BACAK', 'IC_BACAK'] },
  { pattern: /rear ?delt|face ?pull|reverse ?fl|arka omuz/, primary: ['ARKA_OMUZ'], secondary: ['TRAPEZ'] },
  { pattern: /lateral|side ?raise|yan (omuz|açış)/, primary: ['YAN_OMUZ'], secondary: ['TRAPEZ'] },
  { pattern: /front ?raise|ön (omuz|açış)/, primary: ['ON_OMUZ'], secondary: [] },
  { pattern: /shrug/, primary: ['TRAPEZ'], secondary: [] },
  { pattern: /overhead|shoulder ?press|military|ohp|arnold|omuz ?press/, primary: ['ON_OMUZ', 'YAN_OMUZ'], secondary: ['TRICEPS', 'TRAPEZ'] },
  { pattern: /pull ?up|chin ?up|barfiks|pull ?down|\slat\s/, primary: ['KANAT'], secondary: ['BICEPS', 'ARKA_OMUZ'] },
  { pattern: /\brows?\b|kürek/, primary: ['KANAT', 'TRAPEZ'], secondary: ['ARKA_OMUZ', 'BICEPS'] },
  { pattern: /hyperextension|back ?extension|\sbel\s/, primary: ['BEL'], secondary: ['KALCA', 'ARKA_BACAK'] },
  { pattern: /incline/, primary: ['GOGUS', 'ON_OMUZ'], secondary: ['TRICEPS'] },
  { pattern: /fly|flye|pec ?deck|crossover|cross ?over/, primary: ['GOGUS'], secondary: ['ON_OMUZ'] },
  { pattern: /bench|chest|göğüs|push ?up|şınav|dip/, primary: ['GOGUS'], secondary: ['ON_OMUZ', 'TRICEPS'] },
  { pattern: /tricep|push ?down|skull|kickback|french/, primary: ['TRICEPS'], secondary: [] },
  { pattern: /hammer/, primary: ['BICEPS'], secondary: ['ON_KOL'] },
  { pattern: /curl|bicep/, primary: ['BICEPS'], secondary: ['ON_KOL'] },
  { pattern: /wrist|forearm|ön ?kol|farmer/, primary: ['ON_KOL'], secondary: [] },
  { pattern: /oblique|russian|side ?plank|woodchop|yan karın/, primary: ['YAN_KARIN'], secondary: ['KARIN'] },
  { pattern: /crunch|plank|sit ?up|leg ?raise|karın|hollow|\sab\s/, primary: ['KARIN'], secondary: ['YAN_KARIN'] },
]

/** The muscles an exercise most likely works, from its name; failing that, from its group. */
export function suggestMuscles(name: string, group: MuscleGroup | null): MuscleSet {
  // Both ways: Turkish turns "BARFİKS" into "barfiks" but "Incline" into "ıncline".
  const text = ` ${name.toLocaleLowerCase('tr-TR')} | ${name.toLowerCase()} `
  const rule = RULES.find((entry) => entry.pattern.test(text))
  return rule ? { primary: [...rule.primary], secondary: [...rule.secondary] } : groupMuscles(group)
}
