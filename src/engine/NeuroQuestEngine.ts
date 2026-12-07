import {
  DialogueState,
  Dir4,
  NpcCharacter,
  ParkourCrystal,
  ParkourPlatform,
  RoomData,
  ScreenMode,
  SceneProp,
  LakeDuck,
  CompletionCertificate
} from '../models/GameTypes';
import { MuseumCatalog } from '../models/MuseumCatalog';
import { AudioEngine, FootstepSurface } from '../services/AudioEngine';
import { TelemetryService } from '../services/TelemetryService';

interface CharStyle {
  hair: string;
  hairStyle?: string;
  outfit: string;
  shirt: string;
  acc: string;
  eyeColor: string;
  glasses?: boolean;
}

export class NeuroQuestEngine {
  public static readonly COLS = 16;
  public static readonly ROWS = 11;
  public static readonly ROOM_COLS = 12;
  public static readonly ROOM_ROWS = 9;

  private static readonly EXTERIOR_TREES = [
    { x: 0.9, y: 1.3 },
    { x: 2.3, y: 2.1 },
    { x: 0.8, y: 4.4 },
    { x: 2.2, y: 6.4 },
    { x: 1.0, y: 8.9 },
    { x: 3.1, y: 9.6 },
    { x: 14.7, y: 1.5 },
    { x: 15.1, y: 4.3 },
    { x: 14.8, y: 6.6 },
  ];

  private static readonly PARKOUR_TREES = [
    { x: 0.9, y: 1.4 },
    { x: 1.0, y: 9.4 },
    { x: 15.1, y: 1.4 },
    { x: 15.0, y: 9.4 },
  ];

  public screen: ScreenMode = 'title';
  public roomIndex = 0;
  public completedRooms: boolean[] = [false, false, false, false, false, false];
  public xp = 0;
  public npcTalked = false;
  public doorUnlocked = false;
  public doorShakeTimer = 0;

  public keys: Record<string, boolean> = {};
  public touch = { up: false, down: false, left: false, right: false };
  public autoTarget: { x: number; y: number } | null = null;

  public player = {
    x: 5.5,
    y: 8.5,
    z: 0,
    vz: 0,
    coyote: 0,
    dir: 'up' as Dir4,
    frame: 0,
    moving: false,
    swimming: false,
  };

  public playerBubble = { text: '', timer: 0 };
  private duck = {
    x: 11.8,
    y: 9.4,
    dir: 1,
    quackTimer: 0,
    nextQuackIn: 3.5, // primeiro quack automático após 3,5s no sítio
  };

  public parkour = {
    fromIdx: 0,
    toIdx: 1,
    entering: false,
    platforms: [] as ParkourPlatform[],
    crystals: [] as ParkourCrystal[],
    px: 0,
    py: 0
  };

  public dialogue: DialogueState = {
    open: false,
    npcObj: null,
    step: 0,
    isRepeatBlock: false,
    fullText: '',
    shownChars: 0,
    timer: 0,
    blipCount: 0,
  };

  public readonly exteriorNpc: NpcCharacter = MuseumCatalog.createExteriorNpc();
  public readonly rooms: RoomData[] = MuseumCatalog.createRooms();
  public readonly audio: AudioEngine;
  public readonly telemetry: TelemetryService;

  public leaves = Array.from({ length: 42 }, () => ({
    x: Math.random() * NeuroQuestEngine.COLS,
    y: Math.random() * NeuroQuestEngine.ROWS,
    vx: 0.25 + Math.random() * 0.35,
    vy: 0.18 + Math.random() * 0.25,
    phase: Math.random() * Math.PI * 2,
    color: ['#f97316', '#facc15', '#84cc16', '#ef4444'][Math.floor(Math.random() * 4)],
  }));

  public sparkles: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }> = [];

  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private textures: Record<string, HTMLCanvasElement> = {};
  private tileSize = 48;
  private offsetX = 0;
  private offsetY = 0;
  private rafId: number | null = null;
  private lastTime = 0;
  private onStateChange?: () => void;
  private onOpenMinigame?: (roomIdx: number) => void;
  private onVictory?: (finalXp: number) => void;
  private certificate!: CompletionCertificate;
  private static EXTERIOR_COLS: any;
  private static EXTERIOR_ROWS: any;
  
  constructor(
      telemetry: TelemetryService,
      audio: AudioEngine,
      callbacks?: {
        onStateChange?: () => void;
        onOpenMinigame?: (roomIdx: number) => void;
        onVictory?: (finalXp: number) => void;
      }
  ) {
    this.telemetry = telemetry;
    this.audio = audio;
    this.onStateChange = callbacks?.onStateChange;
    this.onOpenMinigame = callbacks?.onOpenMinigame;
    this.onVictory = callbacks?.onVictory;
  }

  public attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.buildProceduralTextures();
    this.resizeCanvas();
    this.lastTime = performance.now();
    this.startLoop();
  }

  public detachCanvas(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas = null;
    this.ctx = null;
  }

  public resizeCanvas(): void {
    if (!this.canvas || typeof window === 'undefined') return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.recomputeViewport(this.canvas.width, this.canvas.height);
  }
  private emit(): void {
    this.onStateChange?.();
  }
  public handlePointerDown(clientX: number, clientY: number): void {
    if (!this.canvas) return;
    this.audio.init(() => this.screen !== 'title' && !this.dialogue.open);
    const rect = this.canvas.getBoundingClientRect();
    const gx = (clientX - rect.left - this.offsetX) / this.tileSize;
    const gy = (clientY - rect.top - this.offsetY) / this.tileSize;
    this.autoTarget = { x: gx, y: gy };
  }



  private recomputeViewport(viewW: number, viewH: number): void {
    const cols =
      this.screen === 'room'
        ? NeuroQuestEngine.ROOM_COLS
        : NeuroQuestEngine.COLS;
    const rows =
      this.screen === 'room'
        ? NeuroQuestEngine.ROOM_ROWS
        : NeuroQuestEngine.ROWS;

    const baseSize = Math.min(viewW / Math.min(cols, 14), viewH / Math.min(rows, 11));
    this.tileSize = Math.max(30, Math.floor(baseSize));
    this.updateCamera(viewW, viewH, cols, rows);
  }
  private updateCamera(
      viewW: number,
      viewH: number,
      cols: number,
      rows: number
    ): void {
      const mapW = cols * this.tileSize;
      const mapH = rows * this.tileSize;

      if (mapW > viewW) {
        const px = this.player.x * this.tileSize;
        const targetX = viewW / 2 - px;
        this.offsetX = Math.max(viewW - mapW, Math.min(0, Math.floor(targetX)));
      } else {
        this.offsetX = Math.floor((viewW - mapW) / 2);
      }

      if (mapH > viewH) {
        const py = this.player.y * this.tileSize;
        const targetY = viewH / 2 - py;
        this.offsetY = Math.max(viewH - mapH, Math.min(0, Math.floor(targetY)));
      } else {
        this.offsetY = Math.floor((viewH - mapH) / 2);
      }
    }

  public enterExterior(px = 11.0, py = 5.4): void {
    this.screen = 'exterior';
    this.player.x = px;
    this.player.y = py;
    this.player.z = 0;
    this.player.vz = 0;
    this.player.swimming = false;
    this.autoTarget = null;
    this.touch = { up: false, down: false, left: false, right: false };
    this.resizeCanvas();
    this.emit();
  }

  public createHubProps(): SceneProp[] {
    return [
      {
        id: 'hub_pond',
        type: 'pond',
        x: 120,
        y: 260,
        width: 180,
        height: 110,
        solid: true,
        visible: true,
      },
      {
        id: 'hub_campfire',
        type: 'campfire',
        x: 360,
        y: 290,
        width: 44,
        height: 44,
        solid: true,
        visible: true,
      },
      {
        id: 'hub_well',
        type: 'well',
        x: 470,
        y: 210,
        width: 56,
        height: 64,
        solid: true,
        visible: true,
      },
    ];
  }

  public lakeDuck: LakeDuck = {
    x: 170,
    y: 305,
    minX: 138,
    maxX: 268,
    speed: 22,
    direction: 1,
    bobOffset: 0,
  };

  private updateLakeDuck(dt: number, timeSec: number): void {
    this.lakeDuck.x += this.lakeDuck.speed * this.lakeDuck.direction * dt;

    if (this.lakeDuck.x >= this.lakeDuck.maxX) {
      this.lakeDuck.x = this.lakeDuck.maxX;
      this.lakeDuck.direction = -1;
    } else if (this.lakeDuck.x <= this.lakeDuck.minX) {
      this.lakeDuck.x = this.lakeDuck.minX;
      this.lakeDuck.direction = 1;
    }

    this.lakeDuck.bobOffset = Math.sin(timeSec * 4) * 2.5;
  }

  public completeGame(erasCompleted: string[], score: number, totalArtifacts: number, elapsedSeconds: number): CompletionCertificate {
    this.certificate = {
      completed: true,
      completedAt: new Date().toLocaleDateString('pt-BR'),
      erasCompleted,
      score,
      totalArtifacts,
      elapsedSeconds,
    };
    return this.certificate;
  }

  public enterRoom(idx: number): void {
    const safeIdx = Math.max(0, Math.min(this.rooms.length - 1, idx));
    this.screen = 'room';
    this.roomIndex = safeIdx;
    const room = this.rooms[safeIdx];
    this.npcTalked = Boolean(room.npc.completed);
    this.doorUnlocked = Boolean(room.npc.completed);
    this.player.x = 6.0;
    this.player.y = 6.45;
    this.player.z = 0;
    this.player.vz = 0;
    this.player.swimming = false;
    this.player.dir = 'up';
    this.autoTarget = null;
    this.touch = { up: false, down: false, left: false, right: false };
    this.playerBubble = { text: `Sala ${room.id}/6 - ${room.era}`, timer: 2.4 };
    this.resizeCanvas();
    this.telemetry.record(room.id, 'ENTROU_SALA', true, this.xp, { era: room.era, titulo: room.title });
    this.emit();
  }

  public startParkour(fromIdx: number, toIdx: number): void {
    this.screen = 'parkour';
    this.parkour.fromIdx = fromIdx;
    this.parkour.toIdx = Math.min(this.rooms.length - 1, toIdx);
    this.parkour.entering = false;
    this.player.x = 1.4;
    this.player.y = 5.5;
    this.player.z = 0;
    this.player.vz = 0;
    this.player.swimming = false;
    this.player.dir = 'right';
    this.autoTarget = null;
    this.touch = { up: false, down: false, left: false, right: false };

    this.parkour.platforms = [
      { x: 3.4, y: 5.5, w: 1.5, h: 1.8, baseY: 5.5, amp: 0, speed: 0, phase: 0, type: 'stone' },
      { x: 5.8, y: 5.5, w: 1.5, h: 1.7, baseY: 5.5, amp: 1.6, speed: 1.9, phase: 0, type: 'raft' },
      { x: 8.3, y: 5.5, w: 1.5, h: 1.8, baseY: 5.5, amp: 0, speed: 0, phase: 0, type: 'stone' },
      { x: 10.8, y: 5.5, w: 1.5, h: 1.7, baseY: 5.5, amp: 1.7, speed: 2.2, phase: Math.PI, type: 'raft' },
      { x: 13.0, y: 5.5, w: 1.3, h: 1.8, baseY: 5.5, amp: 0, speed: 0, phase: 0, type: 'stone' },
    ];
    this.parkour.crystals = [
      { x: 5.8, y: 5.5, collected: false },
      { x: 10.8, y: 5.5, collected: false },
    ];
    this.playerBubble = { text: 'Pule pelas pedras ate o portal!', timer: 2.8 };
    this.resizeCanvas();
    this.emit();
  }

  public triggerJump(): void {
    this.audio.init(() => this.screen !== 'title' && !this.dialogue.open);
    if (this.dialogue.open || this.player.swimming) return;
    if (this.player.z <= 0.02 || this.player.coyote > 0) {
      this.player.vz = 5.4;
      this.player.coyote = 0;
      this.audio.playJump();
    }
  }

  public openDialogue(npcObj: NpcCharacter, contextId: number): void {
    this.dialogue.open = true;
    this.dialogue.npcObj = npcObj;
    this.dialogue.step = 0;
    this.dialogue.isRepeatBlock = Boolean(npcObj.completed);
    this.syncDialogueStepText();
    this.telemetry.record(
        contextId,
        npcObj.completed ? 'REVISOU_LEMBRETE_NPC' : 'INICIOU_CONVERSA_NPC',
        true,
        this.xp,
        { npc: npcObj.name }
    );
    this.emit();
  }

  public closeDialogue(): void {
    this.dialogue.open = false;
      this.autoTarget = null;
    this.emit();
  }

  private syncDialogueStepText(): void {
    const npcObj = this.dialogue.npcObj;
    if (!npcObj) return;
    this.dialogue.fullText = this.dialogue.isRepeatBlock
        ? npcObj.completedText || 'Voce ja entendeu essa explicacao! Pode seguir para a porta destrancada.'
        : npcObj.conversation[this.dialogue.step]?.npc || '';
    this.dialogue.shownChars = 0;
    this.dialogue.timer = 0;
    this.dialogue.blipCount = 0;
  }

  public advanceDialogueChoice(nextStep: number): void {
    if (nextStep === -2) {
      this.closeDialogue();
      return;
    }
    if (nextStep === -1) {
      if (this.dialogue.npcObj) {
        this.dialogue.npcObj.completed = true;
      }
        this.autoTarget = null;
      this.closeDialogue();
      if (this.screen === 'room') {
        const room = this.rooms[this.roomIndex];
        const wasLocked = !this.doorUnlocked;
        this.npcTalked = true;
        this.doorUnlocked = true;
        if (wasLocked) {
          this.audio.playUnlockChime();
          for (let i = 0; i < 18; i++) {
            this.sparkles.push({
              x: 6.0 + (Math.random() - 0.5) * 1.2,
              y: 0.7 + (Math.random() - 0.5) * 0.6,
              vx: (Math.random() - 0.5) * 1.6,
              vy: (Math.random() - 0.5) * 1.6,
              life: 1.0,
              color: i % 2 === 0 ? '#4ade80' : '#fde047',
            });
          }
          this.telemetry.record(room.id, 'PORTA_DESTRANCADA', true, this.xp, { guardiao: room.npc.name });
        }
        this.playerBubble = { text: 'Entendido! Porta destrancada!', timer: 2.6 };
      } else if (this.screen === 'exterior') {
        this.playerBubble = { text: 'Entendido! Vamos explorar!', timer: 2.5 };
      }
      this.emit();
    } else {
      if (nextStep === 0 && this.dialogue.step > 0) {
        this.playerBubble = { text: 'Ouvindo a explicacao de novo...', timer: 2.0 };
      }
      this.dialogue.step = nextStep;
      this.audio.playBlip();
      this.syncDialogueStepText();
      this.emit();
    }
  }

  public triggerInteract(): void {
    if (this.screen === 'exterior') {
      if (Math.hypot(this.player.x - this.duck.x, this.player.y - this.duck.y) < 1.65) {
        this.duck.quackTimer = 2.2;
        return;
      }
      if (Math.hypot(this.player.x - this.exteriorNpc.x, this.player.y - this.exteriorNpc.y) <= 1.65) {
        this.openDialogue(this.exteriorNpc, 0);
      } else if (Math.hypot(this.player.x - this.duck.x, this.player.y - this.duck.y) <= 1.55) {
        this.audio.playQuack();
        this.duck.quackTimer = 2.0;
        this.playerBubble = { text: 'Quack! Patinho nadando feliz!', timer: 2.2 };
      } else if (Math.hypot(this.player.x - 8.35, this.player.y - 4.7) <= 1.45) {
        this.audio.playBlip();
        this.playerBubble = { text: 'Terminal 2D: "Ola, Mundo da IA!"', timer: 2.4 };
      } else if (this.player.x >= 11.0 && this.player.x <= 13.2 && this.player.y <= 5.55) {
        this.audio.playDoorOpen();
        this.enterRoom(0);
      } else {
        this.playerBubble = { text: 'Nade no lago ou entre na cabana!', timer: 2.2 };
      }
    } else if (this.screen === 'parkour') {
      if (this.player.x >= NeuroQuestEngine.COLS - 2.3) {
        this.parkour.entering = true;
        this.onOpenMinigame?.(this.parkour.fromIdx);
      } else {
        this.triggerJump();
      }
    } else if (this.screen === 'room') {
      const room = this.rooms[this.roomIndex];
      if (Math.hypot(this.player.x - room.npc.x, this.player.y - room.npc.y) <= 1.65) {
        this.openDialogue(room.npc, room.id);
      } else if (Math.hypot(this.player.x - 9.85, this.player.y - 4.85) <= 1.45) {
        this.audio.playBlip();
        this.playerBubble = { text: room.artifact, timer: 2.5 };
      } else if (Math.hypot(this.player.x - 6.0, this.player.y - 4.6) <= 1.45) {
        this.audio.playUnlockChime();
        this.playerBubble = { text: `Reliquia: ${room.artifact}`, timer: 2.6 };
      } else if (this.player.x >= 5.0 && this.player.x <= 7.0 && this.player.y <= 2.1) {
        if (!this.doorUnlocked) {
          this.audio.playLockedDoor();
          this.doorShakeTimer = 0.45;
          this.playerBubble = { text: 'Trancada! Fale com o guardiao!', timer: 2.2 };
        } else {
          this.audio.playDoorOpen();
          this.startParkour(this.roomIndex, Math.min(this.rooms.length - 1, this.roomIndex + 1));
        }
      } else if (this.player.x >= 5.0 && this.player.x <= 7.0 && this.player.y >= 8.2) {
        this.audio.playDoorOpen();
        if (this.roomIndex === 0) this.enterExterior(11.0, 5.4);
        else this.enterRoom(this.roomIndex - 1);
      } else {
        this.playerBubble = { text: 'Fale com o guardiao da sala!', timer: 2.0 };
      }
    }
    this.emit();
  }

  public finishRoomChallenge(idx: number, isCorrect: boolean): void {
    const room = this.rooms[idx];
    if (!this.completedRooms[idx]) {
      this.completedRooms[idx] = true;
      if (isCorrect) {
        this.xp += 150;
      }
    }
    this.audio.playUnlockChime();
    this.telemetry.record(
        room.id,
        'CONCLUIU_MINIGAME_PARKOUR',
        isCorrect,
        this.xp,
        { sala: room.title, acertou: isCorrect, xp: this.xp }
    );
    this.emit();

    if (idx < this.rooms.length - 1) {
      this.enterRoom(idx + 1);
    } else {
      this.telemetry.record(6, 'CONCLUIU_MUSEU_COMPLETO', true, this.xp, {
        xpFinal: this.xp,
      });
      this.onVictory?.(this.xp);
    }
  }


  private getCurrentFootstepSurface(): FootstepSurface {
    if (this.screen === 'room') return 'wood';
    if (this.screen === 'parkour') return 'stone';
    const px = this.player.x;
    const py = this.player.y;
    if ((px >= 4.2 && px <= 6.8) || (py >= 5.2 && py <= 6.8 && px >= 4.2 && px <= 12.2)) return 'stone';
    return 'grass';
  }

  private update(dt: number, modalBlocked: boolean): void {
    if (this.screen === 'title') return;

    if (this.playerBubble.timer > 0) this.playerBubble.timer -= dt;
    if (this.doorShakeTimer > 0) this.doorShakeTimer -= dt;
    if (this.duck.quackTimer > 0) this.duck.quackTimer -= dt;

    if (this.dialogue.open && this.dialogue.shownChars < this.dialogue.fullText.length) {
      this.dialogue.timer += dt;
      const targetChars = Math.floor(this.dialogue.timer * 48);
      if (targetChars > this.dialogue.shownChars) {
        this.dialogue.shownChars = Math.min(this.dialogue.fullText.length, targetChars);
        if (Math.floor(this.dialogue.shownChars / 4) > this.dialogue.blipCount) {
          this.dialogue.blipCount++;
          this.audio.playBlip();
        }
        this.emit();
      }
    }

    this.leaves.forEach((lf) => {
      lf.x += lf.vx * dt;
      lf.y += lf.vy * dt;
      if (lf.x > NeuroQuestEngine.COLS) lf.x = 0;
      if (lf.y > NeuroQuestEngine.ROWS) lf.y = 0;
    });

    this.sparkles.forEach((sp) => {
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt * 1.4;
    });
    this.sparkles = this.sparkles.filter((sp) => sp.life > 0);

    if (this.screen === 'exterior') {
      this.duck.x += this.duck.dir * 0.55 * dt;
      if (this.duck.x > 14.3) {
        this.duck.x = 14.3;
        this.duck.dir = -1;
      } else if (this.duck.x < 9.7) {
        this.duck.x = 9.7;
        this.duck.dir = 1;
      }

      if (this.duck.quackTimer > 0) {
        this.duck.quackTimer = Math.max(0, this.duck.quackTimer - dt);
      }

      // Quack automático a cada 4,5s ~ 8s enquanto estiver no Sítio da IA
      this.duck.nextQuackIn -= dt;
      if (this.duck.nextQuackIn <= 0) {
        this.duck.quackTimer = 1.6;
        this.duck.nextQuackIn = 4.5 + Math.random() * 3.5;
        this.triggerDuckQuackSound();
      }
    }

    if (this.screen === 'parkour') {
      const nowSec = performance.now() * 0.001;
      this.parkour.platforms.forEach((pl) => {
        if (pl.amp > 0) {
          const oldY = pl.y;
          pl.y = pl.baseY + Math.sin(nowSec * pl.speed + pl.phase) * pl.amp;
          const dy = pl.y - oldY;
          if (
              this.player.z <= 0.05 &&
              Math.abs(this.player.x - pl.x) <= pl.w * 0.55 &&
              Math.abs(this.player.y - pl.y) <= pl.h * 0.65
          ) {
            this.player.y += dy;
          }
        }
      });
    }

    if (this.player.z > 0 || this.player.vz !== 0) {
      this.player.z += this.player.vz * dt;
      this.player.vz -= 16.5 * dt;
      if (this.player.z <= 0) {
        this.player.z = 0;
        this.player.vz = 0;
        this.player.coyote = 0.12;
      }
    } else if (this.player.coyote > 0) {
      this.player.coyote -= dt;
    }

    if (!this.dialogue.open && !modalBlocked) {
      let vx = 0;
      let vy = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp'] || this.touch.up) vy -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown'] || this.touch.down) vy += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.touch.left) vx -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight'] || this.touch.right) vx += 1;

      if (vx !== 0 || vy !== 0) {
        this.autoTarget = null;
      } else if (this.autoTarget) {
        const dx = this.autoTarget.x - this.player.x;
        const dy = this.autoTarget.y - this.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.14) {
          vx = dx / dist;
          vy = dy / dist;
        } else {
          this.autoTarget = null;
        }
      }

      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        vx /= len;
        vy /= len;

        if (Math.abs(vx) > Math.abs(vy)) this.player.dir = vx < 0 ? 'left' : 'right';
        else this.player.dir = vy < 0 ? 'up' : 'down';

        const speed = this.player.swimming ? 3.2 : 4.6;
        const maxCols = this.screen === 'room' ? NeuroQuestEngine.ROOM_COLS - 0.8 : NeuroQuestEngine.COLS - 0.8;
        const maxRows = this.screen === 'room' ? NeuroQuestEngine.ROOM_ROWS - 0.5 : NeuroQuestEngine.ROWS - 0.5;
        const minCols = 0.8;
        const minRows = this.screen === 'room' ? 1.5 : 1.2;

        const candX = Math.max(0.35, Math.min(NeuroQuestEngine.COLS - 0.35, this.player.x + vx * speed * dt));
        const candY = Math.max(0.35, Math.min(NeuroQuestEngine.ROWS - 0.35, this.player.y + vy * speed * dt));

        const canMoveTo = (tx: number, ty: number) => {
          if (tx < 0.35 || tx > NeuroQuestEngine.COLS - 0.35 || ty < 0.35 || ty > NeuroQuestEngine.ROWS - 0.35) {
            return false;
          }
          if (this.screen === 'exterior') {
            const atHouseDoor = tx >= 11.75 && tx <= 12.65 && ty >= 4.25 && ty <= 5.05;
            if (!atHouseDoor && tx >= 9.45 && tx <= 14.6 && ty >= 0.66 && ty <= 4.78) {
              return false;
            }
            for (const tr of NeuroQuestEngine.EXTERIOR_TREES) {
              if (Math.hypot(tx - tr.x, ty - (tr.y + 0.22)) <= 0.56) return false;
            }
            if (tx >= 6.05 && tx <= 9.55 && ty >= 0.25 && ty <= 3.95) return false;
if (Math.hypot(tx - this.exteriorNpc.x, ty - this.exteriorNpc.y) <= 0.85) return false;
            if (Math.hypot(tx - 8.35, ty - 4.7) <= 0.72) return false;
            if (Math.hypot(tx - 8.15, ty - 8.35) <= 0.52) return false;
            if (Math.hypot(tx - 7.2, ty - 9.5) <= 0.48) return false;
            return true;
          }
          if (this.screen === 'parkour') {
            return true;
          }
          const room = this.rooms[this.roomIndex];
          if (Math.hypot(tx - room.npc.x, ty - room.npc.y) <= 0.85) return false;
          if (Math.hypot(tx - 9.85, ty - 4.85) <= 0.72) return false;
          if (Math.hypot(tx - 6.0, ty - 4.6) <= 0.75) return false;
          if (ty < 2.55 && (tx < 2.05 || tx > 9.95)) return false;
          if (tx < 2.05 && ty > 4.6 && ty < 5.75) return false;
          return true;
        };

        if (canMoveTo(candX, this.player.y)) this.player.x = candX;
        if (canMoveTo(this.player.x, candY)) this.player.y = candY;

        const wasSwimming = this.player.swimming;
        const nowSwimming =
            this.screen === 'exterior' &&
            this.player.x >= 9.05 &&
            this.player.x <= 15.05 &&
            this.player.y >= 8.25 &&
            this.player.y <= 10.65 &&
            this.player.z <= 0.05;

        this.player.swimming = nowSwimming;
        if (!wasSwimming && nowSwimming) {
          this.audio.playSplash();
          this.playerBubble = { text: 'Tchibum! Nadando no lago!', timer: 2.3 };
        }

        if (this.screen === 'exterior') {
          if (Math.hypot(candX - this.exteriorNpc.x, candY - this.exteriorNpc.y) <= 0.88) {
            this.autoTarget = null;
            this.openDialogue(this.exteriorNpc, 0);
          }
          if (this.player.x >= 11.75 && this.player.x <= 12.55 && this.player.y >= 4.25 && this.player.y <= 4.75) {
            this.audio.playDoorOpen();
            this.enterRoom(0);
          }
        } else if (this.screen === 'parkour') {
          this.parkour.crystals.forEach((cr) => {
            if (!cr.collected && Math.hypot(this.player.x - cr.x, this.player.y - cr.y) <= 0.85) {
              cr.collected = true;
              this.xp += 50;
              this.audio.playUnlockChime();
              this.playerBubble = { text: '+50 XP!', timer: 1.5 };
              this.emit();
            }
          });
          if (!this.parkour.entering && this.player.x >= NeuroQuestEngine.COLS - 1.65) {
            this.parkour.entering = true;
            this.autoTarget = null;
            this.audio.playUnlockChime();
            this.onOpenMinigame?.(this.parkour.fromIdx);
          }
        } else if (this.screen === 'room') {
          const room = this.rooms[this.roomIndex];
          if (Math.hypot(candX - room.npc.x, candY - room.npc.y) <= 0.88) {
            this.autoTarget = null;
            this.openDialogue(room.npc, room.id);
          }
          if (this.player.x >= 5.0 && this.player.x <= 7.0 && this.player.y <= 1.95) {
            this.autoTarget = null;
            this.doorUnlocked = true;
            {
              this.audio.playDoorOpen();
              this.startParkour(this.roomIndex, Math.min(this.rooms.length - 1, this.roomIndex + 1));
            }
          }
          if (this.player.x >= 5.1 && this.player.x <= 6.9 && this.player.y >= 8.42) {
            this.audio.playDoorOpen();
            if (this.roomIndex === 0) this.enterExterior(11.0, 5.4);
            else this.enterRoom(this.roomIndex - 1);
          }
        }

        const prevStep = Math.floor(this.player.frame * 5.2);
        this.player.moving = true;
        this.player.frame += dt;
        if (Math.floor(this.player.frame * 5.2) !== prevStep && this.player.z <= 0.02) {
          if (this.player.swimming) this.audio.playSwimStroke();
          else this.audio.playFootstep(this.getCurrentFootstepSurface());
        }
      } else {
        this.player.moving = false;
      }
    } else {
      this.player.moving = false;
    }

    if (this.screen === 'parkour' && this.player.z <= 0.02) {
      const onLeftBank = this.player.x <= 2.25;
      const onRightBank = this.player.x >= NeuroQuestEngine.COLS - 2.25;
      const onPlat = this.parkour.platforms.some(
          (pl) => Math.abs(this.player.x - pl.x) <= pl.w * 0.56 && Math.abs(this.player.y - pl.y) <= pl.h * 0.58
      );
      if (!onLeftBank && !onRightBank && !onPlat) {
        this.audio.playSplash();
        this.player.x = 1.4;
        this.player.y = 5.5;
        this.autoTarget = null;
        this.playerBubble = { text: 'Ops! Tente pular sobre as pedras!', timer: 2.2 };
      }
    }
  }

  private buildProceduralTextures(): void {
    if (typeof document === 'undefined') return;
    const makeTile = (size: number, drawFn: (g: CanvasRenderingContext2D, s: number) => void) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      if (g) drawFn(g, size);
      return c;
    };

    this.textures.grass = makeTile(64, (g, s) => {
      g.fillStyle = '#5da130';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#6ab338';
      g.fillRect(4, 6, 12, 8);
      g.fillRect(36, 28, 14, 8);
      g.fillStyle = '#4c8724';
      g.fillRect(22, 42, 10, 6);
      g.fillStyle = '#3f731c';
      g.fillRect(16, 52, 2, 5);
      g.fillRect(19, 53, 2, 4);
      g.fillRect(48, 14, 2, 5);
      g.fillStyle = '#facc15';
      g.fillRect(10, 24, 3, 3);
      g.fillStyle = '#f8fafc';
      g.fillRect(44, 46, 3, 3);
    });

    this.textures.dirt = makeTile(64, (g, s) => {
      g.fillStyle = '#c98a4b';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#b8783b';
      g.fillRect(6, 10, 14, 8);
      g.fillRect(38, 34, 16, 9);
      g.fillStyle = '#d79b5e';
      g.fillRect(24, 20, 10, 6);
      g.fillStyle = '#8d5828';
      g.fillRect(14, 48, 3, 3);
      g.fillRect(50, 12, 3, 3);
    });

    this.textures.woodFloor = makeTile(64, (g, s) => {
      const plankColors = ['#c48347', '#b57239', '#ca894e', '#ad6a33'];
      const rowH = s / 4;
      for (let r = 0; r < 4; r++) {
        const y = r * rowH;
        g.fillStyle = plankColors[r % plankColors.length];
        g.fillRect(0, y, s, rowH);

        // Luz sutil na borda superior da tabua e sombra na inferior
        g.fillStyle = 'rgba(255, 224, 185, 0.16)';
        g.fillRect(0, y + 1, s, 2);
        g.fillStyle = '#6b3814';
        g.fillRect(0, y + rowH - 1.5, s, 1.5);

        // Veios da madeira
        g.fillStyle = 'rgba(72, 34, 10, 0.18)';
        g.fillRect((r * 13 + 6) % (s - 18), y + 5, 16, 1.5);
        g.fillRect((r * 21 + 28) % (s - 14), y + 10, 12, 1.5);

        // Emendas intercaladas e pregos
        const jointX = (r % 2 === 0 ? 22 : 48);
        g.fillStyle = '#6b3814';
        g.fillRect(jointX, y, 2, rowH);
        g.fillStyle = '#4a2511';
        g.fillRect(jointX - 4, y + 4, 2, 2);
        g.fillRect(jointX - 4, y + rowH - 5, 2, 2);
        g.fillRect(jointX + 4, y + 4, 2, 2);
        g.fillRect(jointX + 4, y + rowH - 5, 2, 2);
      }
    });

    this.textures.roof = makeTile(32, (g, s) => {
      g.fillStyle = '#c83e2b';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#8f2416';
      g.fillRect(0, 14, s, 2);
      g.fillRect(15, 0, 2, 14);
      g.fillRect(7, 16, 2, 16);
      g.fillRect(23, 16, 2, 16);
    });
  }

  private drawFloatingBubble(x: number, y: number, text: string, bgColor = '#fff8eb'): void {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.font = 'bold 12px Inter, sans-serif';
    const padX = 10;
    const w = ctx.measureText(text).width + padX * 2;
    const h = 24;
    const bx = x - w / 2;
    const by = y - h / 2;

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#2b1810';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 1);
  }

  private drawTree(gx: number, gy: number, time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const cx = this.offsetX + gx * s;
    const cy = this.offsetY + gy * s;
    const sway = Math.sin(time * 2 + gx) * 2;

    ctx.fillStyle = 'rgba(20, 40, 10, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.48, s * 0.72, s * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#693317';
    ctx.fillRect(cx - s * 0.22, cy - s * 0.1, s * 0.44, s * 0.55);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - s * 0.22, cy - s * 0.1, s * 0.44, s * 0.55);

    [
      { dx: -0.35, dy: -0.38, r: 0.46, col: '#2d6a1e' },
      { dx: 0.35, dy: -0.38, r: 0.46, col: '#2d6a1e' },
      { dx: 0, dy: -0.68, r: 0.56, col: '#3f8f29' },
      { dx: -0.15, dy: -0.78, r: 0.35, col: '#65b842' },
    ].forEach((c) => {
      ctx.fillStyle = c.col;
      ctx.beginPath();
      ctx.arc(cx + c.dx * s + sway, cy + c.dy * s, c.r * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e3a12';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });
  }

  private drawRetroComputer2D(cx: number, cy: number, s: number, time: number, screenStyle = 'code'): void {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.fillStyle = 'rgba(25, 12, 6, 0.32)';
    ctx.fillRect(cx - s * 0.48 + 3, cy + s * 0.34, s * 0.96, 8);

    ctx.fillStyle = '#78350f';
    ctx.fillRect(cx - s * 0.48, cy + s * 0.08, s * 0.96, s * 0.32);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(cx - s * 0.52, cy + s * 0.03, s * 1.04, s * 0.10);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(cx - s * 0.52, cy + s * 0.03, s * 1.04, s * 0.10);

    ctx.fillStyle = '#e7e5e4';
    ctx.fillRect(cx - s * 0.36, cy - s * 0.09, s * 0.72, s * 0.12);
    ctx.strokeRect(cx - s * 0.36, cy - s * 0.09, s * 0.72, s * 0.12);
    ctx.fillStyle = '#2b1810';
    ctx.fillRect(cx + s * 0.06, cy - s * 0.05, s * 0.22, 3);
    ctx.fillStyle = Math.sin(time * 8) > 0 ? '#22c55e' : '#15803d';
    ctx.fillRect(cx - s * 0.28, cy - s * 0.05, 4, 4);

    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(cx - s * 0.30, cy - s * 0.50, s * 0.60, s * 0.41);
    ctx.strokeRect(cx - s * 0.30, cy - s * 0.50, s * 0.60, s * 0.41);

    ctx.fillStyle = screenStyle === 'brasil' ? '#064e3b' : '#0f172a';
    ctx.fillRect(cx - s * 0.23, cy - s * 0.44, s * 0.46, s * 0.29);

    const blink = Math.sin(time * 6) > 0;
    if (screenStyle === 'brasil') {
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(cx - s * 0.18, cy - s * 0.39, s * 0.36, s * 0.19);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.37);
      ctx.lineTo(cx + s * 0.14, cy - s * 0.295);
      ctx.lineTo(cx, cy - s * 0.22);
      ctx.lineTo(cx - s * 0.14, cy - s * 0.295);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.arc(cx, cy - s * 0.295, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(cx - s * 0.18, cy - s * 0.39, s * 0.24, 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(cx - s * 0.18, cy - s * 0.33, s * 0.30, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - s * 0.18, cy - s * 0.27, s * 0.18, 3);
      if (blink) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx + s * 0.04, cy - s * 0.27, 5, 4);
      }
    }
  }

  private drawExteriorCuteProps(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;

    this.drawRetroComputer2D(this.offsetX + 8.35 * s, this.offsetY + 4.7 * s, s, time, 'code');

    const signX = this.offsetX + 3.45 * s;
    const signY = this.offsetY + 5.65 * s;
    ctx.fillStyle = '#5c2b0e';
    ctx.fillRect(signX + s * 0.22, signY + s * 0.15, 6, s * 0.42);
    ctx.fillStyle = '#c98849';
    ctx.fillRect(signX, signY, s * 0.56, s * 0.28);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2;
    ctx.strokeRect(signX, signY, s * 0.56, s * 0.28);
    ctx.fillStyle = '#fff8eb';
    ctx.fillRect(signX + 5, signY + 5, s * 0.36, 3);

    [
      { x: 2.85, y: 3.35 },
      { x: 2.95, y: 7.75 },
      { x: 13.1, y: 4.55 },
    ].forEach((m) => {
      const mx = this.offsetX + m.x * s;
      const my = this.offsetY + m.y * s;
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(mx - 3, my, 6, 7);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(mx, my, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx - 4, my - 5, 3, 3);
      ctx.fillRect(mx + 2, my - 4, 2, 2);
    });
  }

  private drawAnimatedPond(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const pondX = this.offsetX + 9.0 * s;
    const pondY = this.offsetY + 8.1 * s;
    const pondW = 6.1 * s;
    const pondH = 2.6 * s;
    ctx.fillStyle = '#4a2912';
    ctx.beginPath();
    ctx.roundRect(pondX - 8, pondY - 8, pondW + 16, pondH + 16, 20);
    ctx.fill();
    ctx.fillStyle = '#dec296';
    ctx.beginPath();
    ctx.roundRect(pondX - 4, pondY - 4, pondW + 8, pondH + 8, 16);
    ctx.fill();
    const baseGrad = ctx.createLinearGradient(pondX, pondY, pondX + pondW, pondY + pondH);
    baseGrad.addColorStop(0, '#38bdf8');
    baseGrad.addColorStop(0.5, '#0284c7');
    baseGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = baseGrad;
    ctx.beginPath();
    ctx.roundRect(pondX, pondY, pondW, pondH, 13);
    ctx.fill();
    const midPad = Math.max(8, s * 0.18);
    const deepGrad = ctx.createLinearGradient(pondX, pondY + midPad, pondX, pondY + pondH - midPad);
    deepGrad.addColorStop(0, 'rgba(14, 165, 233, 0.35)');
    deepGrad.addColorStop(0.5, 'rgba(3, 105, 161, 0.65)');
    deepGrad.addColorStop(1, 'rgba(7, 89, 133, 0.85)');
    ctx.fillStyle = deepGrad;
    ctx.beginPath();
    ctx.roundRect(pondX + midPad, pondY + midPad, pondW - midPad * 2, pondH - midPad * 2, 10);
    ctx.fill();
    for (let r = 0; r < 3; r++) {
      const ry = pondY + pondH * (0.25 + r * 0.25) + Math.sin(time * 2.1 + r * 1.7) * 2.5;
      const rx = pondX + 18 + ((time * 18 + r * 47) % Math.max(24, pondW - 56));
      const rw = Math.max(14, s * 0.36);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.52)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + rw * 0.5, ry - 2.5, rx + rw, ry);
      ctx.stroke();
    }
    const foamInset = 4 + Math.sin(time * 3.2) * 2.2;
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.82)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([9, 6]);
    ctx.lineDashOffset = -time * 14;
    ctx.beginPath();
    ctx.roundRect(pondX + foamInset, pondY + foamInset, pondW - foamInset * 2, pondH - foamInset * 2, 11);
    ctx.stroke();
    ctx.setLineDash([]);
    [
      { bx: 0.28, by: 0.62, sp: 0.45, range: 0.9 },
      { bx: 0.72, by: 0.42, sp: -0.38, range: 0.8 },
    ].forEach((f, idx) => {
      const fx = pondX + pondW * f.bx + Math.sin(time * 1.4 + idx * 2) * (s * f.range);
      const fy = pondY + pondH * f.by + Math.cos(time * 2.2 + idx) * 3;
      const dir = Math.cos(time * 1.4 + idx * 2) * f.sp >= 0 ? 1 : -1;
      ctx.fillStyle = 'rgba(12, 74, 110, 0.52)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - dir * 7, fy);
      ctx.lineTo(fx - dir * 13, fy - 4);
      ctx.lineTo(fx - dir * 13, fy + 4);
      ctx.closePath();
      ctx.fill();
    });
  }

  private drawExterior(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const w = NeuroQuestEngine.COLS * s;
    const h = NeuroQuestEngine.ROWS * s;
    const grassPat = this.textures.grass ? ctx.createPattern(this.textures.grass, 'repeat') : null;
    ctx.fillStyle = grassPat || '#5da130';
    ctx.fillRect(this.offsetX, this.offsetY, w, h);
    const tufts = [
      { gx: 0.8, gy: 1.1 }, { gx: 1.9, gy: 2.3 }, { gx: 2.7, gy: 1.4 }, { gx: 1.2, gy: 4.5 },
      { gx: 2.4, gy: 6.2 }, { gx: 1.1, gy: 8.4 }, { gx: 2.8, gy: 9.7 }, { gx: 7.4, gy: 4.4 },
      { gx: 8.2, gy: 6.9 }, { gx: 7.5, gy: 8.3 }, { gx: 11.5, gy: 7.2 }, { gx: 13.8, gy: 6.2 },
      { gx: 14.6, gy: 7.4 }, { gx: 15.3, gy: 5.5 }, { gx: 15.4, gy: 1.5 },
    ];
    tufts.forEach((t, idx) => {
      const tx = this.offsetX + t.gx * s;
      const ty = this.offsetY + t.gy * s;
      const sway = Math.sin(time * 2.5 + idx * 0.9) * (s * 0.08);
      ctx.strokeStyle = '#3b7a1e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tx - 4, ty + 4);
      ctx.quadraticCurveTo(tx - 5 + sway * 0.6, ty - 2, tx - 3 + sway, ty - 6);
      ctx.moveTo(tx, ty + 4);
      ctx.quadraticCurveTo(tx + sway * 0.8, ty - 3, tx + sway * 1.1, ty - 8);
      ctx.moveTo(tx + 4, ty + 4);
      ctx.quadraticCurveTo(tx + 5 + sway * 0.7, ty - 2, tx + 3 + sway, ty - 6);
      ctx.stroke();
    });
    const dirtPat = this.textures.dirt ? ctx.createPattern(this.textures.dirt, 'repeat') : null;
    ctx.fillStyle = dirtPat || '#c98a4b';
    ctx.fillRect(this.offsetX + 4.3 * s, this.offsetY, 2.4 * s, h);
    ctx.fillRect(this.offsetX + 4.3 * s, this.offsetY + 5.3 * s, 8.2 * s, 1.5 * s);
    this.drawAnimatedPond(time);
    const fx = this.offsetX + 6.2 * s;
    const fy = this.offsetY + 0.4 * s;
    const fw = 3.25 * s;
    const fh = 3.4 * s;
    ctx.fillStyle = '#477d22';
    ctx.beginPath();
    ctx.roundRect(fx, fy, fw, fh, 7);
    ctx.fill();
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2;
    ctx.stroke();
    const drawFenceSegment = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    drawFenceSegment(fx + 2, fy + 2, fx + fw - 2, fy + 2);
    drawFenceSegment(fx + 2, fy + 2, fx + 2, fy + fh - 2);
    drawFenceSegment(fx + fw - 2, fy + 2, fx + fw - 2, fy + fh - 2);
    drawFenceSegment(fx + 2, fy + fh - 2, fx + fw * 0.34, fy + fh - 2);
    drawFenceSegment(fx + fw * 0.66, fy + fh - 2, fx + fw - 2, fy + fh - 2);
    [
      [fx + 2, fy + 2], [fx + fw * 0.5, fy + 2], [fx + fw - 2, fy + 2],
      [fx + 2, fy + fh * 0.5], [fx + fw - 2, fy + fh * 0.5],
      [fx + 2, fy + fh - 2], [fx + fw * 0.34, fy + fh - 2], [fx + fw * 0.66, fy + fh - 2], [fx + fw - 2, fy + fh - 2],
    ].forEach(([px, py]) => {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(px - 4, py - 7, 8, 12);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px - 4, py - 7, 8, 12);
    });
    const gridCols = 4;
    const gridRows = 4;
    const padX = 12;
    const padY = 12;
    const gap = 4;
    const cellW = (fw - padX * 2 - gap * (gridCols - 1)) / gridCols;
    const cellH = (fh - padY * 2 - gap * (gridRows - 1)) / gridRows;
    const cropSway = Math.sin(time * 3.0) * 2.2;
    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        if (r === 3 && (c === 1 || c === 2)) {
          const pathX = fx + padX + c * (cellW + gap);
          const pathY = fy + padY + r * (cellH + gap);
          ctx.fillStyle = '#c98a4b';
          ctx.fillRect(pathX + 2, pathY + 2, cellW - 4, cellH);
          continue;
        }
        const tx = fx + padX + c * (cellW + gap);
        const ty = fy + padY + r * (cellH + gap);
        const cx = tx + cellW / 2;
        const cy = ty + cellH / 2;
        const isWatered = (r + c) % 2 === 0;
        ctx.fillStyle = isWatered ? '#4a2511' : '#783f1d';
        ctx.beginPath();
        ctx.roundRect(tx, ty, cellW, cellH, 4);
        ctx.fill();
        ctx.strokeStyle = '#2b1810';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = isWatered ? '#2f1508' : '#522810';
        ctx.fillRect(tx + 3, ty + cellH * 0.28, cellW - 6, 2.2);
        ctx.fillRect(tx + 3, ty + cellH * 0.56, cellW - 6, 2.2);
        ctx.fillRect(tx + 3, ty + cellH * 0.82, cellW - 6, 2.2);
        if (r === 0) {
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.ellipse(cx + cropSway * 0.2, cy + 3, cellW * 0.36, cellH * 0.18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.ellipse(cx + cropSway * 0.15, cy, cellW * 0.34, cellH * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.ellipse(cx + cropSway * 0.15, cy, cellW * 0.18, cellH * 0.28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#2b1810';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = '#166534';
          ctx.fillRect(cx - 1.5 + cropSway * 0.2, cy - cellH * 0.36, 3, 4.5);
        } else if (r === 1) {
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(cx - 4, cy + 1);
          ctx.lineTo(cx + 4, cy + 1);
          ctx.lineTo(cx, cy + 7);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx - 3, cy);
          ctx.quadraticCurveTo(cx - 4 + cropSway * 0.4, cy - 5, cx - 2 + cropSway * 0.6, cy - 8);
          ctx.moveTo(cx + 2, cy);
          ctx.quadraticCurveTo(cx + 3 + cropSway * 0.4, cy - 6, cx + 2 + cropSway * 0.6, cy - 9);
          ctx.stroke();
        } else if (r === 2) {
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(cx + cropSway * 0.15, cy, cellW * 0.33, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(cx - 1 + cropSway * 0.15, cy - 1, cellW * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#bbf7d0';
          ctx.fillRect(cx - 3 + cropSway * 0.15, cy - 3, 3.5, 2.5);
        } else {
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy + 6);
          ctx.lineTo(cx + cropSway * 0.35, cy - 8);
          ctx.stroke();
          ctx.fillStyle = '#16a34a';
          ctx.beginPath();
          ctx.arc(cx + cropSway * 0.35, cy - 3, cellW * 0.30, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(cx - 4 + cropSway * 0.35, cy - 4, 2.4, 0, Math.PI * 2);
          ctx.arc(cx + 3 + cropSway * 0.35, cy - 1, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    const scX = fx + fw - 14;
    const scY = fy + 18;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(scX - 1.5, scY, 3, 18);
    ctx.fillRect(scX - 9, scY + 4, 18, 2.5);
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(scX - 5, scY + 3, 10, 9);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(scX, scY - 1, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(scX - 8, scY - 4, 16, 2.5);
    ctx.fillRect(scX - 4, scY - 7, 8, 3);
    const hx = this.offsetX + 9.45 * s; const hy = this.offsetY + 0.66 * s; const hw = 5.15 * s; const hh = 4.08 * s; const ink = '#231007'; const deckH = s * 0.34; const deckY = hy + hh - deckH; ctx.fillStyle = 'rgba(15,8,4,0.32)'; ctx.fillRect(hx - 4, hy + hh - 3, hw + 8, 10); ctx.fillStyle = '#8e4f1e'; ctx.fillRect(hx + s * 0.05, deckY, hw - s * 0.10, deckH); ctx.fillStyle = '#a86228'; ctx.fillRect(hx + s * 0.05, deckY + 2, hw - s * 0.10, deckH * 0.35); ctx.fillStyle = '#683610'; ctx.fillRect(hx + s * 0.05, deckY + deckH * 0.52, hw - s * 0.10, s * 0.03); ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.strokeRect(hx + s * 0.05, deckY, hw - s * 0.10, deckH); const woodX = hx + s * 0.24, woodY = hy + s * 1.24, woodW = hw - s * 0.48, woodH = deckY - woodY; ctx.fillStyle = '#c97b32'; ctx.fillRect(woodX, woodY, woodW, woodH); for (let i = 0; i < 14; i++) { const tx = woodX + (woodW / 14) * i; const tw = woodW / 14; ctx.fillStyle = i % 2 === 0 ? '#d6883c' : '#be7029'; ctx.fillRect(tx + 1, woodY + 1, Math.max(1, tw - 2), woodH - 2); ctx.fillStyle = '#884814'; ctx.fillRect(tx + tw - 1.2, woodY + 1, 1.2, woodH - 2); } ctx.fillStyle = 'rgba(20,9,4,0.20)'; ctx.fillRect(woodX + 1, woodY + 1, woodW - 2, s * 0.18); ctx.strokeStyle = ink; ctx.lineWidth = 2.2; ctx.strokeRect(woodX, woodY, woodW, woodH); const chimX = woodX + woodW * 0.72, chimY = hy + s * 0.24, chimW = s * 0.50, chimH = s * 1.00; ctx.fillStyle = '#5a626a'; ctx.fillRect(chimX, chimY, chimW, chimH); ctx.fillStyle = '#7b848e'; ctx.fillRect(chimX + 3, chimY + 6, chimW * 0.45, chimH * 0.18); ctx.fillStyle = '#3b4248'; ctx.fillRect(chimX - 2, chimY, chimW + 4, s * 0.08); ctx.strokeStyle = ink; ctx.lineWidth = 2.1; ctx.strokeRect(chimX, chimY, chimW, chimH); const cx = hx + hw * 0.50, topY = hy + s * 0.22, eaveY = hy + s * 1.26, halfW = hw * 0.56, roofThick = s * 0.24; ctx.fillStyle = '#c97b32'; ctx.beginPath(); ctx.moveTo(woodX + 2, eaveY); ctx.lineTo(cx, topY + roofThick * 0.85); ctx.lineTo(woodX + woodW - 2, eaveY); ctx.closePath(); ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 2.1; ctx.stroke(); ctx.fillStyle = '#c93c28'; ctx.beginPath(); ctx.moveTo(cx - halfW, eaveY); ctx.lineTo(cx, topY); ctx.lineTo(cx + halfW, eaveY); ctx.lineTo(cx + halfW - s * 0.12, eaveY + roofThick * 0.45); ctx.lineTo(cx, topY + roofThick); ctx.lineTo(cx - halfW + s * 0.12, eaveY + roofThick * 0.45); ctx.closePath(); ctx.fill(); ctx.save(); ctx.clip(); for (let rc = 0; rc < 14; rc++) { const rx = cx - halfW + rc * ((halfW * 2) / 14); ctx.fillStyle = rc % 2 === 0 ? '#d84933' : '#ad2d1c'; ctx.fillRect(rx, topY, (halfW * 2) / 14 + 0.8, eaveY - topY + roofThick); } ctx.restore(); ctx.strokeStyle = ink; ctx.lineWidth = 2.3; ctx.beginPath(); ctx.moveTo(cx - halfW, eaveY); ctx.lineTo(cx, topY); ctx.lineTo(cx + halfW, eaveY); ctx.lineTo(cx + halfW - s * 0.12, eaveY + roofThick * 0.45); ctx.lineTo(cx, topY + roofThick); ctx.lineTo(cx - halfW + s * 0.12, eaveY + roofThick * 0.45); ctx.closePath(); ctx.stroke(); const winX = woodX + woodW * 0.16, winY = woodY + woodH * 0.34, winW = s * 0.56, winH = s * 0.56, shW = s * 0.21; ctx.fillStyle = '#24a152'; ctx.fillRect(winX - shW, winY, shW, winH); ctx.fillRect(winX + winW, winY, shW, winH); ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.strokeRect(winX - shW, winY, shW, winH); ctx.strokeRect(winX + winW, winY, shW, winH); ctx.fillStyle = '#7dd3fc'; ctx.fillRect(winX, winY, winW, winH); ctx.fillStyle = '#e0f2fe'; ctx.fillRect(winX + 4, winY + 4, 4, 4); ctx.fillRect(winX + winW * 0.5 + 4, winY + 4, 4, 4); ctx.strokeRect(winX, winY, winW, winH); ctx.beginPath(); ctx.moveTo(winX + winW * 0.5, winY); ctx.lineTo(winX + winW * 0.5, winY + winH); ctx.moveTo(winX, winY + winH * 0.5); ctx.lineTo(winX + winW, winY + winH * 0.5); ctx.stroke(); const doorW = s * 0.64, doorH = s * 0.98, doorX = woodX + woodW * 0.58, doorY = deckY - doorH - 2; ctx.fillStyle = '#eab676'; ctx.fillRect(doorX - 3, doorY - 3, doorW + 6, doorH + 3); ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.strokeRect(doorX - 3, doorY - 3, doorW + 6, doorH + 3); ctx.fillStyle = '#9b5219'; ctx.fillRect(doorX, doorY, doorW, doorH); ctx.fillStyle = '#7d3f10'; ctx.fillRect(doorX + doorW - 4, doorY + 1, 3, doorH - 2); ctx.strokeRect(doorX, doorY, doorW, doorH); ctx.fillStyle = '#93c5fd'; ctx.fillRect(doorX + doorW * 0.22, doorY + doorH * 0.14, doorW * 0.56, doorH * 0.24); ctx.strokeRect(doorX + doorW * 0.22, doorY + doorH * 0.14, doorW * 0.56, doorH * 0.24); ctx.fillStyle = '#facc15'; ctx.fillRect(doorX + doorW * 0.78, doorY + doorH * 0.56, 3.5, 3.5); ctx.fillStyle = '#b91c1c'; ctx.fillRect(doorX - 4, deckY - 4, doorW + 8, s * 0.15); ctx.strokeRect(doorX - 4, deckY - 4, doorW + 8, s * 0.15); this.drawFloatingBubble(hx + hw / 2, hy - 8, 'Casa das Eras da IA', '#fde68a');
    this.drawExteriorCuteProps(time);
    const fireX = this.offsetX + 7.2 * s;
    const fireY = this.offsetY + 9.5 * s;
    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.arc(fireX, fireY, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
    const actors = [
      ...NeuroQuestEngine.EXTERIOR_TREES.map((tr) => ({
        y: tr.y + 0.35,
        fn: () => this.drawTree(tr.x, tr.y, time)
      })),
      {
        y: this.exteriorNpc.y,
        fn: () => {
          this.drawStardewCharacter(this.exteriorNpc.x, this.exteriorNpc.y, 'down', time * 0.5, { hair: this.exteriorNpc.hair, outfit: this.exteriorNpc.outfit, shirt: this.exteriorNpc.shirt, acc: this.exteriorNpc.acc, eyeColor: this.exteriorNpc.eyeColor }, false, 0, false);
          this.drawFloatingBubble(this.offsetX + this.exteriorNpc.x * s, this.offsetY + (this.exteriorNpc.y - 0.95) * s + Math.sin(time * 4) * 3, this.exteriorNpc.completed ? '✅ Guia Gui' : '💬 Guia Gui', '#fae2b8');
        }
      },
      {
        y: this.player.y,
        fn: () => {
          this.drawStardewCharacter(this.player.x, this.player.y, this.player.dir, this.player.moving ? this.player.frame : 0, { hair: '#2b1810', outfit: 'overalls', shirt: '#2563eb', acc: '#facc15', eyeColor: '#1e3a8a' }, true, this.player.z, this.player.swimming);
          if (this.playerBubble.timer > 0) {
            this.drawFloatingBubble(this.offsetX + this.player.x * s, this.offsetY + (this.player.y - 1.15 - this.player.z * 0.8) * s, this.playerBubble.text, '#fae2b8');
          }
        }
      },
      {
        y: 8.35,
        fn: () => this.drawWell(8.15, 8.35),
      },
      {
        y: 9.5,
        fn: () => this.drawCampfire(7.2, 9.5, time),
      },
      {
        y: this.duck.y,
        fn: () => this.drawDuck(time),
      },
    ];
    actors.sort((a, b) => a.y - b.y);
    actors.forEach((a) => a.fn());
    this.leaves.forEach((lf) => {
      const lx = this.offsetX + lf.x * s;
      const ly = this.offsetY + lf.y * s + Math.sin(time * 3 + lf.phase) * 4;
      ctx.fillStyle = lf.color;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 4, 2.5, Math.sin(time * 2 + lf.phase), 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawParkour(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const w = NeuroQuestEngine.COLS * s;
    const h = NeuroQuestEngine.ROWS * s;

    const riverGrad = ctx.createLinearGradient(this.offsetX, this.offsetY, this.offsetX + w, this.offsetY);
    riverGrad.addColorStop(0, '#38bdf8');
    riverGrad.addColorStop(0.18, '#0284c7');
    riverGrad.addColorStop(0.5, '#0369a1');
    riverGrad.addColorStop(0.82, '#0284c7');
    riverGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = riverGrad;
    ctx.fillRect(this.offsetX, this.offsetY, w, h);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.52)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const wy = this.offsetY + ((time * 48 + i * 48) % h);
      const wx = this.offsetX + 2.6 * s + ((i * 1.37) % (NeuroQuestEngine.COLS - 5.5)) * s;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + s * 0.55, wy + 10);
      ctx.stroke();
    }
    for (let i = 0; i < 10; i++) {
      const tw = Math.sin(time * 5 + i * 2.1);
      if (tw > 0.2) {
        const sx = this.offsetX + (2.7 + ((i * 1.9) % (NeuroQuestEngine.COLS - 5.4))) * s;
        const sy = this.offsetY + ((i * 1.3 + time * 0.4) % (NeuroQuestEngine.ROWS - 1)) * s;
        ctx.fillStyle = `rgba(255, 255, 255, ${tw * 0.85})`;
        ctx.fillRect(sx - 3, sy, 7, 2);
        ctx.fillRect(sx, sy - 3, 2, 7);
      }
    }

    const grassPat = this.textures.grass ? ctx.createPattern(this.textures.grass, 'repeat') : null;
    ctx.fillStyle = grassPat || '#5da130';
    ctx.fillRect(this.offsetX, this.offsetY, 2.2 * s, h);
    ctx.fillRect(this.offsetX + (NeuroQuestEngine.COLS - 2.2) * s, this.offsetY, 2.2 * s, h);

    ctx.fillStyle = '#d6b88d';
    ctx.fillRect(this.offsetX + 2.15 * s, this.offsetY, 6, h);
    ctx.fillRect(this.offsetX + (NeuroQuestEngine.COLS - 2.25) * s, this.offsetY, 6, h);

    const foamWave = Math.sin(time * 3.5) * 3;
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(this.offsetX + 2.28 * s + foamWave, this.offsetY);
    ctx.lineTo(this.offsetX + 2.28 * s + foamWave, this.offsetY + h);
    ctx.moveTo(this.offsetX + (NeuroQuestEngine.COLS - 2.32) * s - foamWave, this.offsetY);
    ctx.lineTo(this.offsetX + (NeuroQuestEngine.COLS - 2.32) * s - foamWave, this.offsetY + h);
    ctx.stroke();

    NeuroQuestEngine.PARKOUR_TREES.forEach((tr) => this.drawTree(tr.x, tr.y, time));

    const leftDoorX = this.offsetX + 0.35 * s;
    const leftDoorY = this.offsetY + 4.85 * s;
    ctx.fillStyle = '#57534e';
    ctx.fillRect(leftDoorX, leftDoorY, s * 0.75, s * 1.3);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(leftDoorX, leftDoorY, s * 0.75, s * 1.3);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(leftDoorX + 5, leftDoorY + 6, s * 0.75 - 10, s * 1.3 - 6);

    const rightDoorX = this.offsetX + (NeuroQuestEngine.COLS - 1.35) * s;
    const rightDoorY = this.offsetY + 4.7 * s;
    const portalW = s * 1.05;
    const portalH = s * 1.55;

    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(rightDoorX - s * 0.45, rightDoorY + s * 0.35, s * 0.45, s * 0.9);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2;
    ctx.strokeRect(rightDoorX - s * 0.45, rightDoorY + s * 0.35, s * 0.45, s * 0.9);

    ctx.fillStyle = '#57534e';
    ctx.beginPath();
    ctx.roundRect(rightDoorX - 5, rightDoorY - 6, portalW + 10, portalH + 6, [14, 14, 2, 2]);
    ctx.fill();
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.roundRect(rightDoorX, rightDoorY, portalW, portalH, [10, 10, 0, 0]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#166534';
    ctx.fillRect(rightDoorX + portalW * 0.33, rightDoorY + 4, 2, portalH - 4);
    ctx.fillRect(rightDoorX + portalW * 0.66, rightDoorY + 4, 2, portalH - 4);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(rightDoorX + portalW * 0.22, rightDoorY + portalH * 0.56, 4, 0, Math.PI * 2);
    ctx.fill();

    [rightDoorY - 4, rightDoorY + portalH - 6].forEach((ly) => {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.beginPath();
      ctx.arc(rightDoorX - 8, ly, 9 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(rightDoorX - 11, ly - 3, 6, 6);
    });

    this.drawFloatingBubble(rightDoorX + portalW / 2, rightDoorY - 16, `Desafio Era ${this.parkour.fromIdx + 1}`, '#bbf7d0');

    this.parkour.platforms.forEach((pl) => {
      const px = this.offsetX + (pl.x - pl.w / 2) * s;
      const py = this.offsetY + (pl.y - pl.h / 2) * s;
      const pw = pl.w * s;
      const ph = pl.h * s;

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(px - 4, py - 4, pw + 8, ph + 8, 12);
      ctx.stroke();

      if (pl.type === 'raft') {
        ctx.fillStyle = '#92400e';
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 8);
        ctx.fill();
        ctx.strokeStyle = '#2b1810';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#b45309';
        for (let k = 1; k <= 3; k++) {
          ctx.fillRect(px + (pw * k) / 4 - 1, py + 3, 2, ph - 6);
        }
      } else {
        ctx.fillStyle = '#78716c';
        ctx.beginPath();
        ctx.roundRect(px, py, pw, ph, 14);
        ctx.fill();
        ctx.strokeStyle = '#2b1810';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = '#a8a29e';
        ctx.beginPath();
        ctx.roundRect(px + 5, py + 4, pw - 10, ph - 10, 10);
        ctx.fill();
        ctx.fillStyle = '#4d7c0f';
        ctx.fillRect(px + 8, py + 6, 10, 5);
      }
    });

    this.parkour.crystals.forEach((cr) => {
      if (cr.collected) return;
      const cx = this.offsetX + cr.x * s;
      const cy = this.offsetY + cr.y * s - 8 + Math.sin(time * 5) * 4;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + 8, cy);
      ctx.lineTo(cx, cy + 10);
      ctx.lineTo(cx - 8, cy);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    this.drawStardewCharacter(
        this.player.x,
        this.player.y,
        this.player.dir,
        this.player.moving ? this.player.frame : 0,
        { hair: '#2b1810', outfit: 'overalls', shirt: '#2563eb', acc: '#facc15', eyeColor: '#1e3a8a' },
        true,
        this.player.z,
        false
    );

    if (this.playerBubble.timer > 0) {
      this.drawFloatingBubble(
          this.offsetX + this.player.x * s,
          this.offsetY + (this.player.y - 1.15 - this.player.z * 0.8) * s,
          this.playerBubble.text,
          '#fae2b8'
      );
    }
  }

  private drawStardewCharacter(gx: number, gy: number, dir: string | number, walkPhase: number, style: { hair?: string; outfit?: string; shirt?: string; acc?: string; eyeColor?: string }, isPlayer = false, zHeight = 0, isSwimming = false): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const cx = this.offsetX + gx * s;
    const groundY = this.offsetY + gy * s;
    const cy = groundY - zHeight * s * 0.72;
    const isAirborne = zHeight > 0.03;
    const frame = typeof walkPhase === 'number' ? walkPhase : 0;
    const bob = isAirborne ? 0 : Math.abs(Math.sin(frame * 8)) * 2.5;
    const swing = Math.sin(frame * 8);
    if (isSwimming) {
      const ripple = Math.sin(performance.now() * 0.007 + frame * 6) * 3;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, groundY + s * 0.05, s * 0.34 + ripple, s * 0.13 + ripple * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY + s * 0.05, s * 0.48 - ripple * 0.5, s * 0.18, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const shadowScale = Math.max(0.45, 1 - zHeight * 0.25);
      ctx.fillStyle = 'rgba(20, 10, 5, 0.36)';
      ctx.beginPath();
      ctx.ellipse(cx, groundY + s * 0.34, s * 0.28 * shadowScale, s * 0.11 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!isSwimming) {
      const leftLegY = isAirborne ? -s * 0.04 : swing * (s * 0.045);
      const rightLegY = isAirborne ? s * 0.03 : -swing * (s * 0.045);
      ctx.fillStyle = '#2b1810';
      ctx.fillRect(cx - s * 0.16, cy + s * 0.09 + leftLegY, s * 0.13, s * 0.25);
      ctx.fillRect(cx + s * 0.03, cy + s * 0.09 + rightLegY, s * 0.13, s * 0.25);
      ctx.fillStyle = style.outfit === 'overalls' ? '#1e3a8a' : '#334155';
      ctx.fillRect(cx - s * 0.14, cy + s * 0.10 + leftLegY, s * 0.09, s * 0.17);
      ctx.fillRect(cx + s * 0.05, cy + s * 0.10 + rightLegY, s * 0.09, s * 0.17);
      ctx.fillStyle = '#5c2b0e';
      ctx.fillRect(cx - s * 0.15, cy + s * 0.26 + leftLegY, s * 0.11, s * 0.07);
      ctx.fillRect(cx + s * 0.04, cy + s * 0.26 + rightLegY, s * 0.11, s * 0.07);
    }
    const swimSink = isSwimming ? s * 0.12 : 0;
    const swimBob = isSwimming ? Math.sin(performance.now() * 0.006) * 2.5 : bob;
    ctx.fillStyle = '#2b1810';
    ctx.fillRect(cx - s * 0.23, cy - s * 0.20 - swimBob + swimSink, s * 0.46, isSwimming ? s * 0.20 : s * 0.32);
    ctx.fillStyle = style.shirt || '#2563eb';
    ctx.fillRect(cx - s * 0.20, cy - s * 0.17 - swimBob + swimSink, s * 0.40, isSwimming ? s * 0.16 : s * 0.26);
    if (!isSwimming) {
      if (style.outfit === 'overalls') {
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(cx - s * 0.15, cy - s * 0.17 - bob, s * 0.07, s * 0.26);
        ctx.fillRect(cx + s * 0.08, cy - s * 0.17 - bob, s * 0.07, s * 0.26);
        ctx.fillRect(cx - s * 0.16, cy - s * 0.04 - bob, s * 0.32, s * 0.13);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - s * 0.13, cy - s * 0.04 - bob, s * 0.04, s * 0.04);
        ctx.fillRect(cx + s * 0.09, cy - s * 0.04 - bob, s * 0.04, s * 0.04);
      } else if (style.outfit === 'labcoat') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(cx - s * 0.19, cy - s * 0.17 - bob, s * 0.13, s * 0.26);
        ctx.fillRect(cx + s * 0.06, cy - s * 0.17 - bob, s * 0.13, s * 0.26);
        ctx.fillStyle = style.acc || '#38bdf8';
        ctx.fillRect(cx - s * 0.04, cy - s * 0.15 - bob, s * 0.08, s * 0.18);
      } else if (style.outfit === 'scarf') {
        ctx.fillStyle = style.acc || '#facc15';
        ctx.fillRect(cx - s * 0.18, cy - s * 0.18 - bob, s * 0.36, s * 0.08);
        ctx.fillRect(cx - s * 0.12, cy - s * 0.11 - bob, s * 0.08, s * 0.16);
      } else if (style.acc) {
        ctx.fillStyle = style.acc;
        ctx.fillRect(cx - s * 0.07, cy - s * 0.16 - bob, s * 0.14, s * 0.22);
      }
    }
    if (isSwimming) {
      const stroke = Math.sin(frame * 10) * (s * 0.09);
      ctx.fillStyle = '#f8cba6';
      ctx.fillRect(cx - s * 0.34 - Math.abs(stroke) * 0.4, cy - s * 0.05 + stroke * 0.4, s * 0.11, s * 0.07);
      ctx.fillRect(cx + s * 0.23 + Math.abs(stroke) * 0.4, cy - s * 0.05 - stroke * 0.4, s * 0.11, s * 0.07);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.fillRect(cx - s * 0.28, groundY + s * 0.01, s * 0.56, 3);
    } else {
      const armLift = isAirborne ? -s * 0.11 : 0;
      const armSwing = isAirborne ? 0 : swing * (s * 0.05);
      ctx.fillStyle = '#2b1810';
      ctx.fillRect(cx - s * 0.30, cy - s * 0.16 - bob + armLift - armSwing, s * 0.09, s * 0.24);
      ctx.fillRect(cx + s * 0.21, cy - s * 0.16 - bob + armLift + armSwing, s * 0.09, s * 0.24);
      ctx.fillStyle = style.shirt || '#2563eb';
      ctx.fillRect(cx - s * 0.28, cy - s * 0.14 - bob + armLift - armSwing, s * 0.06, s * 0.14);
      ctx.fillRect(cx + s * 0.22, cy - s * 0.14 - bob + armLift + armSwing, s * 0.06, s * 0.14);
      ctx.fillStyle = '#f8cba6';
      ctx.fillRect(cx - s * 0.28, cy - s * 0.01 - bob + armLift - armSwing, s * 0.06, s * 0.07);
      ctx.fillRect(cx + s * 0.22, cy - s * 0.01 - bob + armLift + armSwing, s * 0.06, s * 0.07);
    }
    const headY = cy - s * 0.41 - swimBob + swimSink * 0.85;
    ctx.fillStyle = '#2b1810';
    ctx.beginPath();
    ctx.arc(cx, headY, s * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8cba6';
    ctx.beginPath();
    ctx.arc(cx, headY, s * 0.21, 0, Math.PI * 2);
    ctx.fill();
    if (isPlayer) {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(cx - s * 0.28, headY - s * 0.14, s * 0.56, s * 0.07);
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(cx, headY - s * 0.13, s * 0.19, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - s * 0.18, headY - s * 0.16, s * 0.36, s * 0.04);
    } else {
      ctx.fillStyle = style.hair || '#451a03';
      ctx.beginPath();
      ctx.arc(cx, headY - s * 0.05, s * 0.22, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cx - s * 0.21, headY - s * 0.11, s * 0.42, s * 0.08);
    }
    if (dir !== 'up') {
      const lookX = dir === 'left' ? -s * 0.04 : dir === 'right' ? s * 0.04 : 0;
      ctx.fillStyle = style.eyeColor || '#1e3a8a';
      ctx.fillRect(cx - s * 0.11 + lookX, headY - s * 0.02, s * 0.05, s * 0.07);
      ctx.fillRect(cx + s * 0.06 + lookX, headY - s * 0.02, s * 0.05, s * 0.07);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - s * 0.10 + lookX, headY - s * 0.02, 2, 2);
      ctx.fillRect(cx + s * 0.07 + lookX, headY - s * 0.02, 2, 2);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(cx - s * 0.15 + lookX, headY + s * 0.05, s * 0.05, s * 0.03);
      ctx.fillRect(cx + s * 0.10 + lookX, headY + s * 0.05, s * 0.05, s * 0.03);
    }
  }

  private drawBookshelf(gx: number, gy: number, s: number, decorType: 'globe' | 'plant' = 'globe'): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const x = this.offsetX + gx * s;
    const y = this.offsetY + gy * s;
    const w = s * 1.42;
    const h = s * 1.32;

    // Sombra projetada no piso e na parede
    ctx.fillStyle = 'rgba(20, 10, 5, 0.36)';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5 + 3, y + h + 2, w * 0.54, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Corpo principal da estante
    ctx.fillStyle = '#6b2f0e';
    ctx.fillRect(x, y, w, h);
    // Moldura superior (cornija) e rodape
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x - 3, y - 4, w + 6, 7);
    ctx.fillRect(x - 2, y + h - 6, w + 4, 6);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeRect(x - 3, y - 4, w + 6, 7);

    const bookColors = ['#b91c1c', '#1d4ed8', '#15803d', '#d97706', '#7e22ce', '#c2410c', '#0e7490'];
    for (let shelf = 0; shelf < 3; shelf++) {
      const sy = y + 6 + shelf * (h * 0.30);
      const sh = h * 0.24;
      ctx.fillStyle = '#361708';
      ctx.fillRect(x + 5, sy, w - 10, sh);
      // Tabua divisoria
      ctx.fillStyle = '#854d0e';
      ctx.fillRect(x + 4, sy + sh, w - 8, 3);

      let bx = x + 7;
      let idx = shelf * 4;
      while (bx < x + w - 13) {
        if (shelf === 1 && idx === 6) {
          // Pergaminho enrolado na prateleira do meio
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(bx, sy + sh - 7, 13, 6);
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(bx, sy + sh - 7, 13, 6);
          ctx.fillStyle = '#b91c1c';
          ctx.fillRect(bx + 5, sy + sh - 7, 3, 6);
          bx += 15;
          idx++;
          continue;
        }
        const bw = 4.5 + (idx % 3);
        const bh = sh * 0.86 - (idx % 2) * 3;
        ctx.fillStyle = bookColors[idx % bookColors.length];
        ctx.fillRect(bx, sy + (sh - bh), bw, bh);
        ctx.fillStyle = 'rgba(255, 248, 220, 0.42)';
        ctx.fillRect(bx + 1, sy + (sh - bh) + 2, bw - 2, 2);
        bx += bw + 1.2;
        idx++;
      }
    }

    // Enfeite no topo da estante
    if (decorType === 'globe') {
      const gxPos = x + w * 0.34;
      const gyPos = y - 12;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(gxPos - 5, y - 6, 10, 3);
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.arc(gxPos, gyPos, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(gxPos - 3, gyPos - 3, 4, 4);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const pxPos = x + w * 0.68;
      ctx.fillStyle = '#b45309';
      ctx.fillRect(pxPos - 5, y - 11, 10, 7);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pxPos - 5, y - 11, 10, 7);
      ctx.fillStyle = '#16a34a';
      ctx.beginPath();
      ctx.arc(pxPos, y - 13, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(pxPos - 5, y - 11, 3, 6);
    }
  }

  private drawEraCenterpiece(roomId: number, pedX: number, pedY: number, s: number, time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const floatY = pedY - s * 0.44 + Math.sin(time * 3.2) * 3.5;
    if (roomId === 1) {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(pedX - s * 0.34, floatY - s * 0.14, s * 0.68, s * 0.28);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 2;
      ctx.strokeRect(pedX - s * 0.34, floatY - s * 0.14, s * 0.68, s * 0.28);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(pedX - s * 0.46, floatY - s * 0.06, s * 0.92, s * 0.12);
      ctx.strokeRect(pedX - s * 0.46, floatY - s * 0.06, s * 0.92, s * 0.12);
      const shift = Math.floor(time * 3) % 2;
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = (i + shift) % 2 === 0 ? '#1d4ed8' : '#ef4444';
        ctx.fillRect(pedX + i * s * 0.16 - 2, floatY - 2, 4, 4);
      }
      ctx.fillStyle = Math.sin(time * 5) > 0 ? '#fde047' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(pedX, floatY - s * 0.24, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (roomId === 2) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(pedX - s * 0.32, floatY - s * 0.32, s * 0.64, s * 0.52);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 2;
      ctx.strokeRect(pedX - s * 0.32, floatY - s * 0.32, s * 0.64, s * 0.52);
      [-0.14, 0.14].forEach((rx, idx) => {
        const cx = pedX + rx * s;
        const cy = floatY - s * 0.14;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const ang = time * (idx === 0 ? 4 : -4);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(ang) * s * 0.09, cy + Math.sin(ang) * s * 0.09);
        ctx.stroke();
      });
      ctx.fillStyle = Math.sin(time * 8) > 0 ? '#4ade80' : '#ef4444';
      ctx.fillRect(pedX - s * 0.18, floatY + s * 0.06, 5, 5);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(pedX + s * 0.10, floatY + s * 0.06, 5, 5);
    } else if (roomId === 3) {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(pedX - s * 0.36, floatY - s * 0.24, s * 0.72, s * 0.42);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 2;
      ctx.strokeRect(pedX - s * 0.36, floatY - s * 0.24, s * 0.72, s * 0.42);
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = Math.sin(time * 6 + k) > 0 ? '#fde047' : '#78350f';
        ctx.fillRect(pedX - s * 0.26 + k * s * 0.11, floatY - s * 0.14, 5, 8);
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(pedX, floatY - s * 0.34, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(pedX + s * 0.09, floatY - s * 0.35, 6, 4);
    } else if (roomId === 4) {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(pedX - s * 0.26, floatY - s * 0.34, s * 0.36, s * 0.54);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 2;
      ctx.strokeRect(pedX - s * 0.26, floatY - s * 0.34, s * 0.36, s * 0.54);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(pedX - s * 0.18, floatY - s * 0.24, s * 0.20, 4);
      ctx.fillRect(pedX - s * 0.18, floatY - s * 0.12, s * 0.20, 4);
      ['#ef4444', '#22c55e', '#facc15'].forEach((col, bi) => {
        ctx.fillStyle = col;
        ctx.fillRect(pedX + s * 0.14, floatY + s * 0.06 - bi * 8, s * 0.26, 7);
        ctx.strokeRect(pedX + s * 0.14, floatY + s * 0.06 - bi * 8, s * 0.26, 7);
      });
    } else if (roomId === 5) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      const nodes = [[pedX - s * 0.24, floatY - s * 0.22], [pedX + s * 0.24, floatY - s * 0.22], [pedX - s * 0.24, floatY + s * 0.14], [pedX + s * 0.24, floatY + s * 0.14]];
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          ctx.beginPath();
          ctx.moveTo(nodes[i][0], nodes[i][1]);
          ctx.lineTo(nodes[j][0], nodes[j][1]);
          ctx.stroke();
        }
      }
      nodes.forEach(([nx, ny], idx) => {
        ctx.fillStyle = Math.sin(time * 5 + idx) > 0 ? '#38bdf8' : '#818cf8';
        ctx.beginPath();
        ctx.arc(nx, ny, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2b1810';
        ctx.stroke();
      });
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(pedX, floatY - s * 0.04, s * 0.10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b1810';
      ctx.stroke();
    } else {
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(pedX - s * 0.34, floatY - s * 0.28, s * 0.68, s * 0.46);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 2;
      ctx.strokeRect(pedX - s * 0.34, floatY - s * 0.28, s * 0.68, s * 0.46);
      for (let row = 0; row < 3; row++) {
        ctx.fillStyle = row % 2 === 0 ? '#22c55e' : '#facc15';
        ctx.fillRect(pedX - s * 0.24, floatY - s * 0.20 + row * 10, s * 0.48, 4);
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(pedX, floatY - s * 0.36, s * 0.14, s * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(pedX + s * 0.11, floatY - s * 0.38, 6, 4);
    }
  }

  private drawRetroComputer(x: number, y: number, s: number, time: number, mode: string): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const deskW = s * 1.15;
    const deskH = s * 0.56;
    const deskX = x - s * 0.12;
    const deskY = y + s * 0.38;

    // Sombra da mesa no piso
    ctx.fillStyle = 'rgba(20, 10, 5, 0.36)';
    ctx.beginPath();
    ctx.ellipse(deskX + deskW * 0.5 + 2, deskY + deskH + 8, deskW * 0.55, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pernas e corpo da escrivaninha de madeira
    ctx.fillStyle = '#5c2b0e';
    ctx.fillRect(deskX + 5, deskY + deskH - 4, 6, 12);
    ctx.fillRect(deskX + deskW - 11, deskY + deskH - 4, 6, 12);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(deskX, deskY, deskW, deskH);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(deskX - 3, deskY - 3, deskW + 6, 7);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(deskX, deskY, deskW, deskH);
    ctx.strokeRect(deskX - 3, deskY - 3, deskW + 6, 7);
    // Gaveta lateral com puxador dourado
    ctx.strokeRect(deskX + deskW * 0.56, deskY + 8, deskW * 0.36, deskH - 14);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(deskX + deskW * 0.71, deskY + 14, 5, 3);

    // Gabinete CPU ao lado do monitor
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + s * 0.72, y + s * 0.04, s * 0.24, s * 0.36);
    ctx.strokeRect(x + s * 0.72, y + s * 0.04, s * 0.24, s * 0.36);
    ctx.fillStyle = Math.sin(time * 9) > 0 ? '#22c55e' : '#15803d';
    ctx.fillRect(x + s * 0.77, y + s * 0.11, 3, 3);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x + s * 0.76, y + s * 0.20, s * 0.16, 2);
    ctx.fillRect(x + s * 0.76, y + s * 0.25, s * 0.16, 2);

    // Monitor CRT
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x - 2, y - 4, s * 0.72, s * 0.50);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 2, y - 4, s * 0.72, s * 0.50);
    ctx.fillStyle = mode === 'brasil' ? '#064e3b' : '#0f172a';
    ctx.fillRect(x + 3, y + 1, s * 0.72 - 10, s * 0.34);
    ctx.fillStyle = mode === 'brasil' ? '#facc15' : '#38bdf8';
    const blink = Math.sin(time * 6) > 0 ? 1 : 0;
    ctx.fillRect(x + 7, y + 6, s * 0.28 + blink * 4, 3);
    ctx.fillStyle = mode === 'brasil' ? '#22c55e' : '#4ade80';
    ctx.fillRect(x + 7, y + 12, s * 0.22, 3);

    // Teclado e mouse sobre a mesa
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(x + 2, y + s * 0.49, s * 0.62, 6);
    ctx.strokeRect(x + 2, y + s * 0.49, s * 0.62, 6);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + s * 0.70, y + s * 0.48, 10, 7);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x + s * 0.72, y + s * 0.49, 5, 4);
  }

  private drawInteriorRoom(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const w = NeuroQuestEngine.ROOM_COLS * s;
    const h = NeuroQuestEngine.ROOM_ROWS * s;
    const room = this.rooms[this.roomIndex];
    if (!room) return;

    // 1. Piso de madeira texturizado
    const woodPat = this.textures.woodFloor ? ctx.createPattern(this.textures.woodFloor, 'repeat') : null;
    ctx.fillStyle = woodPat || '#c69363';
    ctx.fillRect(this.offsetX, this.offsetY, w, h);

    // Sombras ambientais no piso (abaixo da parede superior e nas bordas)
    const topWallShadow = ctx.createLinearGradient(0, this.offsetY + s * 1.45, 0, this.offsetY + s * 2.25);
    topWallShadow.addColorStop(0, 'rgba(26, 11, 4, 0.38)');
    topWallShadow.addColorStop(1, 'rgba(26, 11, 4, 0)');
    ctx.fillStyle = topWallShadow;
    ctx.fillRect(this.offsetX, this.offsetY + s * 1.45, w, s * 0.8);

    const leftWallShadow = ctx.createLinearGradient(this.offsetX, 0, this.offsetX + s * 0.55, 0);
    leftWallShadow.addColorStop(0, 'rgba(26, 11, 4, 0.26)');
    leftWallShadow.addColorStop(1, 'rgba(26, 11, 4, 0)');
    ctx.fillStyle = leftWallShadow;
    ctx.fillRect(this.offsetX, this.offsetY + s * 1.45, s * 0.55, h - s * 1.45);

    const rightWallShadow = ctx.createLinearGradient(this.offsetX + w, 0, this.offsetX + w - s * 0.55, 0);
    rightWallShadow.addColorStop(0, 'rgba(26, 11, 4, 0.26)');
    rightWallShadow.addColorStop(1, 'rgba(26, 11, 4, 0)');
    ctx.fillStyle = rightWallShadow;
    ctx.fillRect(this.offsetX + w - s * 0.55, this.offsetY + s * 1.45, s * 0.55, h - s * 1.45);

    // 2. Parede traseira com lambris de madeira e rodape
    ctx.fillStyle = '#7c3914';
    ctx.fillRect(this.offsetX, this.offsetY, w, s * 1.45);
    ctx.fillStyle = '#682d0e';
    for (let px = this.offsetX + s * 0.4; px < this.offsetX + w - s * 0.4; px += s * 0.75) {
      ctx.fillRect(px, this.offsetY + s * 0.1, 2, s * 0.82);
    }
    // Lambris inferior
    ctx.fillStyle = '#92400e';
    ctx.fillRect(this.offsetX, this.offsetY + s * 0.92, w, s * 0.53);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(this.offsetX, this.offsetY + s * 0.90, w, 4);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(this.offsetX, this.offsetY + s * 1.37, w, s * 0.08);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 3;
    ctx.strokeRect(this.offsetX, this.offsetY, w, h);
    ctx.beginPath();
    ctx.moveTo(this.offsetX, this.offsetY + s * 1.45);
    ctx.lineTo(this.offsetX + w, this.offsetY + s * 1.45);
    ctx.stroke();

    // Arandelas na parede com brilho quente
    [1.85, 10.15].forEach((sx, idx) => {
      const lx = this.offsetX + sx * s;
      const ly = this.offsetY + s * 0.55;
      const pulse = 1 + Math.sin(time * 9 + idx * 2) * 0.08;
      const glow = ctx.createRadialGradient(lx, ly - 4, 2, lx, ly - 4, s * 0.65 * pulse);
      glow.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
      glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly - 4, s * 0.65 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2b1810';
      ctx.fillRect(lx - 2, ly, 4, 10);
      ctx.fillRect(lx - 5, ly, 10, 3);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(lx - 2.5, ly - 7, 5, 7);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(lx, ly - 10, 3.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
    });

    // 3. Janelas com cortinas, floreira e feixes de sol no chao
    [2.2, 9.2].forEach((wx, wIdx) => {
      const x = this.offsetX + wx * s;
      const y = this.offsetY + 0.28 * s;
      const winW = s * 1.15;
      const winH = s * 0.88;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, winW, winH);
      ctx.clip();
      const skyGrad = ctx.createLinearGradient(x, y, x, y + winH);
      skyGrad.addColorStop(0, '#38bdf8');
      skyGrad.addColorStop(0.65, '#bae6fd');
      skyGrad.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(x, y, winW, winH);
      const cloudDrift = ((time * 7 + wIdx * 24) % (winW + 34)) - 17;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.arc(x + cloudDrift, y + winH * 0.26, 6, 0, Math.PI * 2);
      ctx.arc(x + cloudDrift + 6, y + winH * 0.23, 7.5, 0, Math.PI * 2);
      ctx.arc(x + cloudDrift + 12, y + winH * 0.27, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.arc(x + winW * 0.25, y + winH * 0.92, winW * 0.45, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(x + winW * 0.78, y + winH * 0.95, winW * 0.48, Math.PI, 0);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, winW, winH);
      ctx.fillStyle = '#5c2b0e';
      ctx.fillRect(x + winW / 2 - 1.5, y, 3, winH);
      ctx.fillRect(x, y + winH / 2 - 1.5, winW, 3);

      // Cortinas laterais
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(x - 4, y - 2, 8, winH + 2);
      ctx.fillRect(x + winW - 4, y - 2, 8, winH + 2);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 4, y - 2, 8, winH + 2);
      ctx.strokeRect(x + winW - 4, y - 2, 8, winH + 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - 4, y + winH * 0.58, 8, 2.5);
      ctx.fillRect(x + winW - 4, y + winH * 0.58, 8, 2.5);

      // Floreira
      ctx.fillStyle = '#92400e';
      ctx.fillRect(x - 2, y + winH - 2, winW + 4, 6);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(x + 4, y + winH - 5, winW - 8, 4);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(x + 8, y + winH - 7, 3, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + winW * 0.48, y + winH - 7, 3, 3);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(x + winW - 12, y + winH - 7, 3, 3);

      // Luz solar suave projetada no piso
      const sunGrad = ctx.createLinearGradient(x, y + winH, x + s * 0.4, y + s * 3.8);
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.22)');
      sunGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.moveTo(x, y + winH);
      ctx.lineTo(x + winW, y + winH);
      ctx.lineTo(x + winW + s * 0.65, y + s * 3.8);
      ctx.lineTo(x + s * 0.45, y + s * 3.8);
      ctx.closePath();
      ctx.fill();
    });

    // 4. Quadros decorativos emoldurados
    [3.85, 7.35].forEach((qx, idx) => {
      const x = this.offsetX + qx * s;
      const y = this.offsetY + 0.35 * s;
      const qw = s * 0.85;
      const qh = s * 0.72;
      ctx.fillStyle = 'rgba(20, 10, 5, 0.35)';
      ctx.fillRect(x + 2, y + 3, qw, qh);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(x, y, qw, qh);
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, qw, qh);
      ctx.fillStyle = idx === 0 ? '#1e3a8a' : '#14532d';
      ctx.fillRect(x + 5, y + 5, qw - 10, qh - 10);
      if (idx === 0) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x + 9, y + 10, qw - 18, 4);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(x + qw * 0.5, y + qh * 0.62, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(x + qw * 0.35, y + qh * 0.72, 9, Math.PI, 0);
        ctx.arc(x + qw * 0.65, y + qh * 0.72, 8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(x + qw * 0.68, y + qh * 0.34, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // 5. Estantes nos cantos superiores
    this.drawBookshelf(0.55, 1.35, s, 'globe');
    this.drawBookshelf(10.05, 1.35, s, 'plant');

    // 6. Escrivaninha de estudo a esquerda com livro, pena e luminaria
    const deskX = this.offsetX + 0.78 * s;
    const deskY = this.offsetY + 4.82 * s;
    const deskW = s * 1.18;
    const deskH = s * 0.62;
    ctx.fillStyle = 'rgba(20, 10, 5, 0.36)';
    ctx.beginPath();
    ctx.ellipse(deskX + deskW * 0.5 + 2, deskY + deskH + 8, deskW * 0.55, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c2b0e';
    ctx.fillRect(deskX + 5, deskY + deskH - 4, 6, 12);
    ctx.fillRect(deskX + deskW - 11, deskY + deskH - 4, 6, 12);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(deskX, deskY, deskW, deskH);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(deskX - 3, deskY - 3, deskW + 6, 7);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(deskX, deskY, deskW, deskH);
    ctx.strokeRect(deskX - 3, deskY - 3, deskW + 6, 7);
    // Gaveta
    ctx.strokeRect(deskX + 8, deskY + 8, deskW * 0.42, deskH - 14);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(deskX + 8 + deskW * 0.18, deskY + 14, 5, 3);
    // Livro aberto e tinteiro sobre a escrivaninha
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(deskX + 8, deskY - 8, 18, 9);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(deskX + 8, deskY - 8, 18, 9);
    ctx.beginPath();
    ctx.moveTo(deskX + 17, deskY - 8);
    ctx.lineTo(deskX + 17, deskY + 1);
    ctx.stroke();
    // Vela / luminaria com brilho suave
    const lampX = deskX + deskW * 0.78;
    const lampY = deskY - 9;
    const lampGlow = ctx.createRadialGradient(lampX, lampY - 4, 2, lampX, lampY - 4, s * 0.65);
    lampGlow.addColorStop(0, 'rgba(253, 224, 71, 0.32)');
    lampGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lampX, lampY - 4, s * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(lampX - 3, lampY, 6, 9);
    ctx.fillStyle = Math.sin(time * 14) > 0 ? '#facc15' : '#f97316';
    ctx.beginPath();
    ctx.arc(lampX, lampY - 3, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // 7. Carpete central (mantido fosco e suave, com franjas e costura)
    const carpetX = this.offsetX + 3.0 * s;
    const carpetY = this.offsetY + 2.6 * s;
    const carpetW = 6.0 * s;
    const carpetH = 4.3 * s;
    ctx.fillStyle = 'rgba(24, 12, 5, 0.22)';
    ctx.beginPath();
    ctx.roundRect(carpetX + 2, carpetY + 3, carpetW, carpetH, 14);
    ctx.fill();

    // Franjas laterais do tapete
    ctx.strokeStyle = '#d6b88d';
    ctx.lineWidth = 2;
    for (let fy = carpetY + 12; fy < carpetY + carpetH - 10; fy += 7) {
      ctx.beginPath();
      ctx.moveTo(carpetX - 5, fy);
      ctx.lineTo(carpetX, fy);
      ctx.moveTo(carpetX + carpetW, fy);
      ctx.lineTo(carpetX + carpetW + 5, fy);
      ctx.stroke();
    }

    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = room.carpetColor;
    ctx.beginPath();
    ctx.roundRect(carpetX, carpetY, carpetW, carpetH, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(72, 42, 22, 0.34)';
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#d6b88d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(carpetX, carpetY, carpetW, carpetH, 14);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(214, 184, 141, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.roundRect(carpetX + 8, carpetY + 8, carpetW - 16, carpetH - 16, 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // 8. Porta superior reforçada e degrau de pedra
    const dx = this.offsetX + 5.35 * s;
    const dy = this.offsetY + 0.25 * s;
    const dw = s * 1.3;
    const dh = s * 1.2;
    ctx.fillStyle = 'rgba(20, 10, 5, 0.3)';
    ctx.fillRect(dx - 2, this.offsetY + 1.45 * s + 2, dw + 4, s * 0.34);
    ctx.fillStyle = '#78716c';
    ctx.fillRect(dx, this.offsetY + 1.45 * s, dw, s * 0.32);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2;
    ctx.strokeRect(dx, this.offsetY + 1.45 * s, dw, s * 0.32);

    ctx.fillStyle = '#451a03';
    ctx.fillRect(dx - 5, dy - 5, dw + 10, dh + 5);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(dx - 5, dy - 5, dw + 10, dh + 5);
    ctx.fillStyle = this.doorUnlocked ? '#15803d' : '#7f1d1d';
    ctx.fillRect(dx, dy, dw, dh);
    // Tabuas e ferragens da porta
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.fillRect(dx + dw * 0.33, dy, 2, dh);
    ctx.fillRect(dx + dw * 0.66, dy, 2, dh);
    ctx.fillStyle = '#334155';
    ctx.fillRect(dx, dy + dh * 0.22, dw, 4);
    ctx.fillRect(dx, dy + dh * 0.74, dw, 4);
    ctx.fillStyle = this.doorUnlocked ? '#4ade80' : '#facc15';
    ctx.beginPath();
    ctx.arc(dx + dw * 0.80, dy + dh * 0.52, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 3;
    ctx.strokeRect(dx, dy, dw, dh);
    this.drawFloatingBubble(dx + dw * 0.5, dy - 8, this.doorUnlocked ? '🔓 Liberada' : '🔒 Trancada', this.doorUnlocked ? '#bbf7d0' : '#fecaca');

    // 9. Capacho de saida inferior
    const exitX = this.offsetX + 5.1 * s;
    const exitY = this.offsetY + 8.35 * s;
    const exitW = s * 1.8;
    const exitH = s * 0.45;
    ctx.fillStyle = 'rgba(20, 10, 5, 0.28)';
    ctx.fillRect(exitX + 2, exitY + 2, exitW, exitH);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(exitX, exitY, exitW, exitH);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(exitX + 4, exitY + 4, exitW - 8, exitH - 8);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2;
    ctx.strokeRect(exitX, exitY, exitW, exitH);
    this.drawFloatingBubble(this.offsetX + 6.0 * s, this.offsetY + 8.2 * s, room.id === 1 ? '🏡 Sair p/ Sítio' : `⬅ Voltar Sala ${room.id - 1}`, '#fed7aa');

    // 10. Estacao de computador a direita
    this.drawRetroComputer(this.offsetX + 9.85 * s, this.offsetY + 4.85 * s, s, time, room.id === 6 ? 'brasil' : 'code');

    // 11. Pedestal central escalonado com veludo e holofote
    const pedX = this.offsetX + 6.0 * s;
    const pedY = this.offsetY + 4.6 * s;
    const spotGlow = ctx.createRadialGradient(pedX, pedY - s * 0.35, 4, pedX, pedY - s * 0.35, s * 1.15);
    spotGlow.addColorStop(0, 'rgba(254, 240, 138, 0.26)');
    spotGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = spotGlow;
    ctx.beginPath();
    ctx.arc(pedX, pedY - s * 0.35, s * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(20, 10, 5, 0.38)';
    ctx.beginPath();
    ctx.ellipse(pedX + 2, pedY + s * 0.38, s * 0.58, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Base escalonada
    ctx.fillStyle = '#5c2b0e';
    ctx.fillRect(pedX - s * 0.54, pedY + s * 0.24, s * 1.08, s * 0.14);
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(pedX - s * 0.54, pedY + s * 0.24, s * 1.08, s * 0.14);
    // Coluna
    ctx.fillStyle = '#78350f';
    ctx.fillRect(pedX - s * 0.44, pedY - s * 0.18, s * 0.88, s * 0.44);
    ctx.strokeRect(pedX - s * 0.44, pedY - s * 0.18, s * 0.88, s * 0.44);
    // Topo com almofada de veludo
    ctx.fillStyle = '#b45309';
    ctx.fillRect(pedX - s * 0.50, pedY - s * 0.25, s * 1.0, s * 0.12);
    ctx.strokeRect(pedX - s * 0.50, pedY - s * 0.25, s * 1.0, s * 0.12);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(pedX - s * 0.38, pedY - s * 0.29, s * 0.76, 5);

    this.drawEraCenterpiece(room.id, pedX, pedY, s, time);
    this.drawFloatingBubble(pedX, pedY - s * 1.08, `✨ ${room.artifact}`, '#e0f2fe');

    // 12. Atores e moveis baixos ordenados por profundidade (Y-sorting)
    const actors = [
      ...[1.1, 10.4].map((px) => ({
        y: 7.65,
        fn: () => {
          const x = this.offsetX + px * s;
          const y = this.offsetY + 7.2 * s;
          ctx.fillStyle = 'rgba(20, 10, 5, 0.34)';
          ctx.beginPath();
          ctx.ellipse(x + s * 0.25 + 2, y + s * 0.72, s * 0.32, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          // Vaso de terracota
          ctx.fillStyle = '#b45309';
          ctx.fillRect(x + 2, y + s * 0.34, s * 0.46, s * 0.36);
          ctx.fillStyle = '#d97706';
          ctx.fillRect(x - 1, y + s * 0.28, s * 0.52, s * 0.10);
          ctx.strokeStyle = '#2b1810';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + s * 0.34, s * 0.46, s * 0.36);
          ctx.strokeRect(x - 1, y + s * 0.28, s * 0.52, s * 0.10);
          // Folhagem em camadas
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(x + s * 0.25, y + s * 0.18, s * 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(x + s * 0.18, y + s * 0.12, s * 0.18, 0, Math.PI * 2);
          ctx.fill();
        },
      })),
      ...[2.3, 9.2].map((cx) => ({
        y: 7.65,
        fn: () => {
          const x = this.offsetX + cx * s;
          const y = this.offsetY + 7.55 * s;
          ctx.fillStyle = 'rgba(20, 10, 5, 0.32)';
          ctx.beginPath();
          ctx.ellipse(x + 2, y + s * 0.08, s * 0.35, s * 0.21, 0, 0, Math.PI * 2);
          ctx.fill();
          // Pufe estofado com costura e botao
          ctx.fillStyle = '#9a3412';
          ctx.beginPath();
          ctx.ellipse(x, y + 3, s * 0.33, s * 0.20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#2b1810';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#d97706';
          ctx.beginPath();
          ctx.ellipse(x, y - 1, s * 0.31, s * 0.17, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(x, y - 1, 2.5, 0, Math.PI * 2);
          ctx.fill();
        },
      })),
      {
        y: room.npc.y,
        fn: () => {
          this.drawStardewCharacter(room.npc.x, room.npc.y, 'down', time * 0.5, { hair: room.npc.hair, outfit: room.npc.outfit, shirt: room.npc.shirt, acc: room.npc.acc, eyeColor: room.npc.eyeColor }, false, 0, false);
          this.drawFloatingBubble(this.offsetX + room.npc.x * s, this.offsetY + (room.npc.y - 0.95) * s + Math.sin(time * 4) * 3, room.npc.completed ? `✅ ${room.npc.name}` : `💬 ${room.npc.name}`, '#fae2b8');
        },
      },
      {
        y: this.player.y,
        fn: () => {
          this.drawStardewCharacter(this.player.x, this.player.y, this.player.dir, this.player.moving ? this.player.frame : 0, { hair: '#2b1810', outfit: 'overalls', shirt: '#2563eb', acc: '#facc15', eyeColor: '#1e3a8a' }, true, this.player.z, this.player.swimming);
          if (this.playerBubble.timer > 0) {
            this.drawFloatingBubble(this.offsetX + this.player.x * s, this.offsetY + (this.player.y - 1.15 - this.player.z * 0.8) * s, this.playerBubble.text, '#fae2b8');
          }
        },
      },
    ].sort((a, b) => a.y - b.y);
    actors.forEach((a) => a.fn());
  }

  private renderScene(time: number): void {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    if (this.canvas && this.ctx) {
      const cols =
        this.screen === 'room'
          ? NeuroQuestEngine.ROOM_COLS
          : NeuroQuestEngine.COLS;
      const rows =
        this.screen === 'room'
          ? NeuroQuestEngine.ROOM_ROWS
          : NeuroQuestEngine.ROWS;
      this.offsetX = 0;
      this.offsetY = 0;
      const baseW = cols * this.tileSize;
      const baseH = rows * this.tileSize;
      const scaleX = this.canvas.width / baseW;
      const scaleY = this.canvas.height / baseH;
      this.ctx.save();
      this.ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    }
    ctx.fillStyle = this.screen === 'parkour' ? '#0369a1' : this.screen === 'room' ? '#c69363' : '#5da130';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (this.screen === 'room') {
      this.drawInteriorRoom(time);
    } else if (this.screen === 'parkour') {
      this.drawParkour(time);
    } else {
      this.drawExterior(time);
    }
  }

  private startLoop(): void {
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      const modalEl = typeof document !== 'undefined' ? document.getElementById('neuroquest-mg-modal') : null;
      const modalBlocked = Boolean(modalEl && !modalEl.classList.contains('hidden'));
      this.update(dt, modalBlocked);
      this.renderScene(now * 0.001);
      if (typeof requestAnimationFrame !== 'undefined') {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    if (typeof requestAnimationFrame !== 'undefined') {
      this.rafId = requestAnimationFrame(tick);
    }
  }
  private drawWell(gx: number, gy: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const cx = this.offsetX + gx * s;
    const cy = this.offsetY + gy * s;
    const ink = '#2b1810';

    // Sombra
    ctx.fillStyle = 'rgba(20, 10, 5, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.28, s * 0.52, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base circular de pedra
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.12, s * 0.44, s * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Parede cilíndrica
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(cx - s * 0.42, cy - s * 0.08, s * 0.84, s * 0.2);
    ctx.strokeRect(cx - s * 0.42, cy - s * 0.08, s * 0.84, s * 0.2);

    ctx.fillStyle = '#57534e';
    ctx.fillRect(cx - s * 0.16, cy - s * 0.08, 2, s * 0.2);
    ctx.fillRect(cx + s * 0.16, cy - s * 0.08, 2, s * 0.2);

    // Borda superior e água interna
    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.ellipse(cx, cy - s * 0.08, s * 0.44, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.ellipse(cx, cy - s * 0.08, s * 0.31, s * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Postes de madeira
    ctx.fillStyle = '#78350f';
    ctx.fillRect(cx - s * 0.36, cy - s * 0.54, s * 0.09, s * 0.46);
    ctx.fillRect(cx + s * 0.27, cy - s * 0.54, s * 0.09, s * 0.46);
    ctx.strokeRect(cx - s * 0.36, cy - s * 0.54, s * 0.09, s * 0.46);
    ctx.strokeRect(cx + s * 0.27, cy - s * 0.54, s * 0.09, s * 0.46);

    // Manivela e corda
    ctx.fillStyle = '#92400e';
    ctx.fillRect(cx - s * 0.28, cy - s * 0.4, s * 0.56, 4);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.38);
    ctx.lineTo(cx, cy - s * 0.16);
    ctx.stroke();

    // Telhado vermelho
    ctx.fillStyle = '#c83e2b';
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.48, cy - s * 0.48);
    ctx.lineTo(cx, cy - s * 0.8);
    ctx.lineTo(cx + s * 0.48, cy - s * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  private drawCampfire(gx: number, gy: number, time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const cx = this.offsetX + gx * s;
    const cy = this.offsetY + gy * s;
    const flicker = Math.sin(time * 14) * 2.5;
    const pulse = 1 + Math.sin(time * 10) * 0.1;

    // Brilho no chão
    const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, s * 0.85 * pulse);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.38)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.85 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Cinzas e pedras ao redor
    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, s * 0.34, s * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    [0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6].forEach((ang, idx) => {
      const sx = cx + Math.cos(ang) * s * 0.3;
      const sy = cy + 3 + Math.sin(ang) * s * 0.18;
      ctx.fillStyle = idx % 2 === 0 ? '#a8a29e' : '#78716c';
      ctx.beginPath();
      ctx.arc(sx, sy, s * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b1810';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });

    // Lenhas cruzadas
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.22, cy - 2);
    ctx.lineTo(cx + s * 0.22, cy + 7);
    ctx.moveTo(cx + s * 0.22, cy - 2);
    ctx.lineTo(cx - s * 0.22, cy + 7);
    ctx.stroke();

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.22, cy - 2);
    ctx.lineTo(cx + s * 0.22, cy + 7);
    ctx.moveTo(cx + s * 0.22, cy - 2);
    ctx.lineTo(cx - s * 0.22, cy + 7);
    ctx.stroke();

    // Chama externa e interna
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.18, cy + 2);
    ctx.quadraticCurveTo(cx - s * 0.2, cy - s * 0.22, cx + flicker * 0.6, cy - s * 0.38);
    ctx.quadraticCurveTo(cx + s * 0.2, cy - s * 0.22, cx + s * 0.18, cy + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.1, cy + 1);
    ctx.quadraticCurveTo(cx - s * 0.1, cy - s * 0.15, cx - flicker * 0.5, cy - s * 0.25);
    ctx.quadraticCurveTo(cx + s * 0.1, cy - s * 0.15, cx + s * 0.1, cy + 1);
    ctx.closePath();
    ctx.fill();
  }

  private drawDuck(time: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.tileSize;
    const cx = this.offsetX + this.duck.x * s;
    const bob = Math.sin(time * 4.5) * 2.2;
    const cy = this.offsetY + this.duck.y * s + bob;
    const dir = this.duck.dir >= 0 ? 1 : -1;
    const ripple = Math.sin(time * 5) * 3;

    // Ondulação na água
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.1, s * 0.28 + ripple, s * 0.1, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Corpo
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.03, s * 0.21, s * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1810';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cabeça
    const headX = cx + dir * s * 0.12;
    const headY = cy - s * 0.12;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(headX, headY, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bico laranja
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(headX + dir * s * 0.13, headY + s * 0.02, s * 0.07, s * 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Olho
    ctx.fillStyle = '#1e1b18';
    ctx.beginPath();
    ctx.arc(headX + dir * s * 0.04, headY - s * 0.02, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Balão de Quack ao interagir
    if (this.duck.quackTimer > 0) {
      const label = 'Quack! 🦆';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      const boxW = ctx.measureText(label).width + 18;
      const boxH = 22;
      const bx = cx - boxW * 0.5;
      const by = cy - s * 0.45 - boxH;

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 7);
      ctx.fill();
      ctx.strokeStyle = '#5c2b0e';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#2b1810';
      ctx.fillText(label, cx, by + 15);
    }
  }
  private triggerDuckQuackSound(): void {
    // Respeita o botão de mudo (🔇) do HUD
    const audioAny = this.audio as unknown as {
      muted?: boolean;
      playQuack?: () => void;
    };
    if (audioAny?.muted) return;

    if (typeof audioAny?.playQuack === 'function') {
      audioAny.playQuack();
      return;
    }

    if (typeof window === 'undefined') return;
    const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      // Gera dois "quacks" curtos seguidos ("quack-quack!")
      [0, 0.17].forEach((offset, idx) => {
        const start = now + offset;
        const duration = idx === 0 ? 0.12 : 0.16;

        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        // Timbre nasal característico de pato
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320, start);
        osc.frequency.exponentialRampToValueAtTime(430, start + duration * 0.3);
        osc.frequency.exponentialRampToValueAtTime(230, start + duration);

        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(950, start);
        filter.frequency.exponentialRampToValueAtTime(1400, start + duration * 0.35);
        filter.frequency.exponentialRampToValueAtTime(750, start + duration);
        filter.Q.value = 4.5;

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + duration + 0.02);
      });

      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 500);
    } catch {
      // Ignora caso o navegador bloqueie áudio antes de interação
    }
  }
}
// === FLUXO 4 BALOES POR GUARDIAO + PERGUNTA FINAL DO PARKOUR ===
export interface ParkourEraQuestion {
  era: string;
  centerObject: string;
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface GuardianParkourFlow {
  era: string;
  centerObject: string;
  bubbles: [string, string, string, string];
  parkourEndQuestion: ParkourEraQuestion;
}

export const GUARDIAN_PARKOUR_FLOWS: GuardianParkourFlow[] = [
  {
    era: "Era da Logica e Computacao Simbolica",
    centerObject: "Maquina Analitica / Cartoes Perfurados",
    bubbles: [
      "Bem-vindo a Era da Logica e Computacao Simbolica, quando pensar em calcular com precisao mudou a historia da ciencia.",
      "No centro desta sala esta uma representacao dos cartoes perfurados e engrenagens da Maquina Analitica, base da programacao por instrucoes.",
      "Ela serviu para executar sequencias de operacoes matematicas automaticamente com base em regras definidas, sem depender apenas de contas manuais.",
      "Agora siga para o parkour desta era: quando voce chegar ao final dele, vou testar o que voce entendeu sobre esse objeto central."
    ],
    parkourEndQuestion: {
      era: "Era da Logica e Computacao Simbolica",
      centerObject: "Maquina Analitica / Cartoes Perfurados",
      prompt: "Voce chegou ao fim do parkour! Com base no que o guardiao explicou sobre o objeto no centro da sala, qual era a funcao dos cartoes perfurados?",
      options: [
        "Fornecer instrucoes e dados para guiar o calculo automatico",
        "Renderizar graficos 3D em tempo real",
        "Substituir completamente a eletricidade por energia solar"
      ],
      correctIndex: 0
    }
  },
  {
    era: "Era dos Sistemas Especialistas e Regras",
    centerObject: "Base de Conhecimento (Se / Entao)",
    bubbles: [
      "Voce entrou na Era dos Sistemas Especialistas, marcada pela tentativa de codificar o raciocinio de especialistas humanos em regras claras.",
      "O objeto no centro da sala simboliza uma Base de Conhecimento estruturada em condicoes SE-ENTAO e motor de inferencia.",
      "Ele serviu para diagnosticar problemas, apoiar decisoes e responder consultas aplicando regras logicas sobre fatos conhecidos.",
      "Encare o parkour desta era com atencao: a pergunta sobre o funcionamento desse objeto central vem no final do trajeto."
    ],
    parkourEndQuestion: {
      era: "Era dos Sistemas Especialistas e Regras",
      centerObject: "Base de Conhecimento (Se / Entao)",
      prompt: "Fim do parkour! Lembrando do objeto no centro da sala desta era, o que define um sistema baseado em regras?",
      options: [
        "Aplicar regras condicionais (SE/ENTAO) sobre fatos para concluir algo",
        "Aprender apenas por tentativa e erro sem nenhuma regra",
        "Funcionar exclusivamente como um banco de imagens"
      ],
      correctIndex: 0
    }
  },
  {
    era: "Era do Machine Learning Estatistico",
    centerObject: "Modelo Estatistico e Dados de Treino",
    bubbles: [
      "Aqui estamos na Era do Machine Learning Estatistico, quando os sistemas passaram a extrair padroes diretamente dos dados.",
      "No centro da sala ha um nucleo de treino estatistico que ajusta parametros a partir de exemplos historicos.",
      "Ele serviu para fazer previsoes, classificar informacoes e reconhecer padroes em cenarios onde escrever regras na mao era inviavel.",
      "Passe pelo parkour desta era: no final dele, voce vai responder sobre como esse modelo central aprende."
    ],
    parkourEndQuestion: {
      era: "Era do Machine Learning Estatistico",
      centerObject: "Modelo Estatistico e Dados de Treino",
      prompt: "Parkour concluido! De acordo com o que foi explicado sobre o nucleo no centro da sala, de onde vem o aprendizado principal?",
      options: [
        "Do ajuste de padroes estatisticos a partir de dados de exemplo",
        "De adivinhacao aleatoria sem historico de dados",
        "Apenas da troca fisica de cabos no gabinete"
      ],
      correctIndex: 0
    }
  },
  {
    era: "Era das Redes Neurais e Deep Learning",
    centerObject: "Rede Neural Multicamada",
    bubbles: [
      "Bem-vindo a Era do Deep Learning, impulsionada por redes neurais profundas e maior poder de processamento paralelo.",
      "O objeto no centro da sala representa uma rede neural em camadas com pesos ajustados durante o treinamento.",
      "Ela serviu para lidar com dados complexos e nao estruturados — como imagens, audio e linguagem — extraindo representacoes em varios niveis.",
      "Siga para o parkour desta era: a pergunta sobre essa rede do centro da sala espera por voce no final."
    ],
    parkourEndQuestion: {
      era: "Era das Redes Neurais e Deep Learning",
      centerObject: "Rede Neural Multicamada",
      prompt: "Voce chegou ao final do parkour! Com base no objeto central desta era, por que a rede em camadas se destaca em dados complexos?",
      options: [
        "Combina camadas e pesos ajustaveis para extrair padroes complexos",
        "Elimina a necessidade de qualquer calculo matematico",
        "Armazena textos apenas em ordem alfabetica"
      ],
      correctIndex: 0
    }
  },
  {
    era: "Era da IA Generativa e Modelos Modernos",
    centerObject: "Nucleo de Atencao e Geracao",
    bubbles: [
      "Esta e a Era da IA Generativa e dos modelos modernos, focada em compreender contexto e gerar novos conteudos.",
      "No centro da sala esta o nucleo de atencao e predicao de tokens que modela relacoes entre elementos de uma sequencia.",
      "Ele serviu para redigir textos, auxiliar na programacao, resumir informacoes e apoiar tarefas criativas e analiticas com base no contexto.",
      "Complete o parkour desta era: no final dele, eu te pergunto o que esse nucleo central faz ao gerar uma resposta."
    ],
    parkourEndQuestion: {
      era: "Era da IA Generativa e Modelos Modernos",
      centerObject: "Nucleo de Atencao e Geracao",
      prompt: "Fim do parkour! Olhando para o objeto no centro da sala desta era, o que ele faz ao gerar uma resposta?",
      options: [
        "Avalia o contexto e preve a continuacao mais coerente em sequencia",
        "Copia um unico arquivo fixo sem analisar o contexto",
        "Desliga a memoria temporaria antes de ler a entrada"
      ],
      correctIndex: 0
    }
  }
];
