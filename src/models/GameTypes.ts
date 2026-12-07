export interface ApiInteractionLog {
  sessaoId: string;
  periodoHistorico: number;
  eixoTematico: string;
  abordagem: string;
  tipoEvento: string;
  acertou: boolean;
  pontuacaoAtual: number;
  detalhes: Record<string, unknown>;
  dataHora: string;
}

export interface DialogueChoice {
  label: string;
  next: number;
}

export interface DialogueStep {
  options?: any;
  npc: string;
  choices: DialogueChoice[];
}

export interface NpcCharacter {
  name: string;
  role: string;
  x: number;
  y: number;
  hair: string;
  hairStyle?: string;
  outfit: string;
  shirt: string;
  acc: string;
  eyeColor: string;
  glasses?: boolean;
  completed: boolean;
  completedText: string;
  conversation: DialogueStep[];
}

export interface RoomData {
  id: number;
  era: string;
  periodRange?: string;
  title: string;
  artifact: string;
  globalHighlight?: string;
  brazilHighlight?: string;
  sourceRef?: string;
  carpetColor: string;
  npc: NpcCharacter;
}

export interface ParkourPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  baseY: number;
  amp: number;
  speed: number;
  phase: number;
  type: 'stone' | 'raft';
}

export interface ParkourCrystal {
  x: number;
  y: number;
  collected: boolean;
}

export interface DialogueState {
  open: boolean;
  npcObj: NpcCharacter | null;
  step: number;
  isRepeatBlock: boolean;
  fullText: string;
  shownChars: number;
  timer: number;
  blipCount: number;
}

export type ScreenMode = 'title' | 'exterior' | 'parkour' | 'room';
export type Dir4 = 'up' | 'down' | 'left' | 'right';

export type PropType =
    | 'tree'
    | 'house'
    | 'computer'
    | 'pond'
    | 'campfire'
    | 'well'
    | 'plant_spot'
    | 'pedestal'
    | 'door';

export interface SceneProp {
  id: string;
  type: PropType;
  x: number;
  y: number;
  width: number;
  height: number;
  solid: boolean;
  visible: boolean;
  label?: string;
}

export interface LakeDuck {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  direction: 1 | -1;
  bobOffset: number;
}

export interface CompletionCertificate {
  completed: boolean;
  completedAt: string;
  erasCompleted: string[];
  score: number;
  totalArtifacts: number;
  elapsedSeconds: number;
}