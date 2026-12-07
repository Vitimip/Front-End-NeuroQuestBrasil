import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { NeuroQuestEngine } from '../engine/NeuroQuestEngine';
import { AudioEngine } from '../services/AudioEngine';
import { TelemetryService } from '../services/TelemetryService';
import { getLogoAssetUri, NeuroQuestLogo } from '../components/NeuroQuestLogo';

interface EraChallenge {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const FALLBACK_CHALLENGES: EraChallenge[] = [
  {
    question:
      'Com base no que o guardiao explicou sobre a Era 1 e o objeto no centro da sala, para que serviam os passos formais e a logica binaria/simbolica?',
    options: [
      'Executar operacoes e decisoes logicas com precisao e repetibilidade',
      'Renderizar ambientes 3D em tempo real',
      'Substituir completamente a matematica por sorteios',
      'Armazenar videos em alta definicao'
    ],
    correctIndex: 0,
    explanation:
      'Na Era 1, formalizar logica e calculo permitiu executar passos precisos e repetiveis em vez de depender apenas de improviso.'
  },
  {
    question:
      'Lembrando da Era 2 (1950-1970) e do objeto central da sala, o que os sistemas dessa fase faziam ao resolver problemas?',
    options: [
      'Exploravam representacoes e caminhos de busca de forma simbolica',
      'Treinavam modelos gigantes apenas com prompts de texto',
      'Funcinavam sem nenhuma instrucao ou estado',
      'Serviram apenas para imprimir fotografias coloridas'
    ],
    correctIndex: 0,
    explanation:
      'Entre 1950 e 1970, a IA focou na representacao simbolica e na busca estruturada de solucoes para problemas.'
  },
  {
    question:
      'De acordo com o que vimos sobre a Era 3 (1970-1990) e a base de conhecimento no centro da sala, como um sistema especialista opera?',
    options: [
      'Aplica regras SE-ENTAO sobre fatos para concluir ou diagnosticar algo',
      'Aprende sozinho sem nenhuma regra ou base de conhecimento',
      'Gera musicas aleatorias sem nenhuma logica',
      'Ignora o conhecimento de especialistas humanos'
    ],
    correctIndex: 0,
    explanation:
      'Sistemas especialistas combinam uma base de conhecimento (regras SE-ENTAO) com um motor de inferencia para chegar a conclusoes.'
  },
  {
    question:
      'Com base na Era 4 (1990-2010) e no modelo estatistico central, qual e a vantagem de aprender com dados e exemplos?',
    options: [
      'Generalizar padroes para novos casos sem escrever todas as regras na mao',
      'Eliminar a necessidade de qualquer dado historico',
      'Funcionar apenas com um unico numero fixo',
      'Impedir qualquer previsao ou classificacao'
    ],
    correctIndex: 0,
    explanation:
      'Na Era 4, modelos estatisticos e de aprendizado de maquina passaram a extrair padroes de dados para generalizar em novos exemplos.'
  },
  {
    question:
      'No final do percurso da Era 5 (2010-Presente), o que o nucleo de atencao e redes profundas do centro da sala faz ao processar sequencias?',
    options: [
      'Avalia relacoes de contexto entre elementos para prever e gerar respostas coerentes',
      'Apaga todo o contexto antes de ler a entrada',
      'Trabalha sem nenhum peso ou parametro ajustavel',
      'Serve apenas para somar dois numeros inteiros'
    ],
    correctIndex: 0,
    explanation:
      'Modelos modernos com atencao e redes profundas avaliam o contexto e as relacoes entre elementos para gerar saidas coerentes.'
  },
  {
    question:
      'Na Sala 6 (Especial Brasil), como os modelos e iniciativas nacionais contribuem para a IA?',
    options: [
      'Adaptando treino e dados ao portugues e ao contexto cultural brasileiro',
      'Ignorando o idioma portugues em todas as tarefas',
      'Limitando-se a copiar sistemas estrangeiros sem adaptacao',
      'Bloqueando pesquisas cientificas no pais'
    ],
    correctIndex: 0,
    explanation:
      'A Sala 6 destaca o foco no portugues, na cultura e na pesquisa/infraestrutura cientifica do Brasil.'
  }
];

export const NeuroQuestScreen: React.FC = () => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const isCompactHeight = screenHeight < 660;
  const isNarrowWidth = screenWidth < 520;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const [, setTick] = useState(0);
  const [playerName, setPlayerName] = useState<string>('Explorador(a)');
  const [muted, setMuted] = useState<boolean>(false);
  const [activeMinigameRoom, setActiveMinigameRoom] = useState<number | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [victoryXp, setVictoryXp] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [downloadingCert, setDownloadingCert] = useState<boolean>(false);

  const forceRender = useCallback(() => {
    setTick((t) => (t + 1) % 1_000_000);
  }, []);

  const { engine, audio } = useMemo(() => {
    const telemetry = new TelemetryService();
    const audioEngine = new AudioEngine();
    const gameEngine = new NeuroQuestEngine(telemetry, audioEngine, {
      onStateChange: () => forceRender(),
      onOpenMinigame: (roomIdx: number) => {
        setSelectedOption(null);
        setQuizFeedback(null);
        setActiveMinigameRoom(roomIdx);
      },
      onVictory: (finalXp: number) => {
        const totalSecs = Math.max(1, Math.floor((Date.now() - startTimeRef.current) / 1000));
        setElapsedSeconds(totalSecs);
        gameEngine.completeGame(
            gameEngine.rooms.map((r) => r.era),
            finalXp,
            gameEngine.rooms.length,
            totalSecs
        );
        setVictoryXp(finalXp);
      },
    });
    return { engine: gameEngine, audio: audioEngine };
  }, [forceRender]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    engine.attachCanvas(canvas);
    const onResize = () => engine.resizeCanvas();
    window.addEventListener('resize', onResize);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      observer = new ResizeObserver(() => engine.resizeCanvas());
      observer.observe(canvas.parentElement);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
      engine.detachCanvas();
    };
  }, [engine]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Escape' && engine.dialogue.open) {
        engine.closeDialogue();
        return;
      }

      if (engine.dialogue.open && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        if (engine.dialogue.shownChars < engine.dialogue.fullText.length) {
          engine.dialogue.shownChars = engine.dialogue.fullText.length;
          forceRender();
        } else {
          const stepData = engine.dialogue.npcObj?.conversation?.[engine.dialogue.step];
          const opts = stepData?.options || stepData?.choices;
          if (engine.dialogue.isRepeatBlock || !opts || opts.length === 0) {
            engine.advanceDialogueChoice(-1);
          }
        }
        return;
      }

      engine.keys[e.code] = true;

      if (e.code === 'Space') {
        e.preventDefault();
        engine.triggerJump();
      } else if (e.code === 'KeyE' || e.code === 'Enter') {
        if (engine.screen !== 'title' && activeMinigameRoom === null && victoryXp === null) {
          engine.triggerInteract();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      engine.keys[e.code] = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [engine, activeMinigameRoom, victoryXp, forceRender]);

  const handleStartJourney = () => {
    if (!playerName.trim()) {
      setPlayerName('Explorador(a)');
    }
    startTimeRef.current = Date.now();
    setVictoryXp(null);
    setActiveMinigameRoom(null);
    engine.enterExterior();
  };

  const handleRestartJourney = () => {
    startTimeRef.current = Date.now();
    setVictoryXp(null);
    setActiveMinigameRoom(null);
    engine.enterExterior();
  };

  const handleToggleAudio = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    const anyAudio = audio as unknown as {
      setMuted?: (m: boolean) => void;
      toggleMute?: () => void;
      muted?: boolean;
    };
    if (typeof anyAudio.setMuted === 'function') {
      anyAudio.setMuted(nextMuted);
    } else if (typeof anyAudio.toggleMute === 'function') {
      anyAudio.toggleMute();
    } else {
      anyAudio.muted = nextMuted;
    }
  };

  const getCurrentChallenge = (roomIdx: number): EraChallenge => {
    const room = engine.rooms[roomIdx] as unknown as {
      quiz?: EraChallenge;
      challenge?: EraChallenge;
    };
    if (room?.quiz?.question && Array.isArray(room.quiz.options)) {
      return room.quiz;
    }
    if (room?.challenge?.question && Array.isArray(room.challenge.options)) {
      return room.challenge;
    }
    return FALLBACK_CHALLENGES[roomIdx % FALLBACK_CHALLENGES.length];
  };

  const handleConfirmQuizAnswer = () => {
    if (activeMinigameRoom === null || selectedOption === null || quizFeedback !== null) return;
    const challenge = getCurrentChallenge(activeMinigameRoom);
    const isCorrect = selectedOption === challenge.correctIndex;
    const finishedIdx = activeMinigameRoom;

    if (isCorrect) {
      setQuizFeedback({
        ok: true,
        text: `Correto! Você ganhou os pontos da era! ${challenge.explanation}`,
      });
    } else {
      setQuizFeedback({
        ok: false,
        text: `Resposta incorreta (+0 XP), mas você pode seguir em frente! ${challenge.explanation}`,
      });
    }

    setTimeout(() => {
      setActiveMinigameRoom(null);
      setSelectedOption(null);
      setQuizFeedback(null);
      engine.finishRoomChallenge(finishedIdx, isCorrect);
    }, isCorrect ? 1000 : 1700);
  };

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleDownloadCertificatePng = async () => {
    if (Platform.OS !== 'web') return;
    setDownloadingCert(true);
    try {
      const certW = 1200;
      const certH = 860;
      const canvas = document.createElement('canvas');
      canvas.width = certW;
      canvas.height = certH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const bgGrad = ctx.createLinearGradient(0, 0, certW, certH);
      bgGrad.addColorStop(0, '#fffbeb');
      bgGrad.addColorStop(0.5, '#fef3c7');
      bgGrad.addColorStop(1, '#fde68a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, certW, certH);

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 14;
      ctx.strokeRect(24, 24, certW - 48, certH - 48);

      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      ctx.strokeRect(44, 44, certW - 88, certH - 88);

      // Desenha o logotipo com fundo externo limpo e proporção 4:3
      const logoUri = getLogoAssetUri();
      if (logoUri) {
        await new Promise<void>((resolve) => {
          const logoImg = new window.Image();
          logoImg.crossOrigin = 'anonymous';
          logoImg.src = logoUri;
          logoImg.onload = () => {
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = logoImg.width;
            tempCanvas.height = logoImg.height;
            const tCtx = tempCanvas.getContext('2d');
            if (tCtx) {
              tCtx.drawImage(logoImg, 0, 0);
              const imgData = tCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
              const data = imgData.data;
              const w = tempCanvas.width;
              const h = tempCanvas.height;
              const visited = new Uint8Array(w * h);
              const isBg = (i: number) =>
                  data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 225;

              const stack: number[] = [0, w - 1, (h - 1) * w, h * w - 1];
              while (stack.length > 0) {
                const pos = stack.pop()!;
                if (visited[pos]) continue;
                visited[pos] = 1;
                const p = pos * 4;
                if (!isBg(p)) continue;
                data[p + 3] = 0;
                const x = pos % w;
                const y = (pos - x) / w;
                if (x > 0 && !visited[pos - 1]) stack.push(pos - 1);
                if (x < w - 1 && !visited[pos + 1]) stack.push(pos + 1);
                if (y > 0 && !visited[pos - w]) stack.push(pos - w);
                if (y < h - 1 && !visited[pos + w]) stack.push(pos + w);
              }
              tCtx.putImageData(imgData, 0, 0);
            }

            const targetW = 240;
            const targetH = 180; // 4:3
            ctx.drawImage(
                tempCanvas,
                (certW - targetW) / 2,
                64,
                targetW,
                targetH
            );
            resolve();
          };
          logoImg.onerror = () => resolve();
        });
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#78350f';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.fillText('CERTIFICADO DE CONCLUSÃO', certW / 2, 290);

      ctx.fillStyle = '#92400e';
      ctx.font = '20px sans-serif';
      ctx.fillText('Museu Interativo da História da Inteligência Artificial', certW / 2, 326);

      ctx.fillStyle = '#451a03';
      ctx.font = '22px sans-serif';
      ctx.fillText('Certificamos que', certW / 2, 384);

      const finalName = playerName.trim() || 'Explorador(a)';
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'bold 46px Georgia, serif';
      ctx.fillText(finalName, certW / 2, 444);

      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(certW / 2 - 260, 460);
      ctx.lineTo(certW / 2 + 260, 460);
      ctx.stroke();

      ctx.fillStyle = '#2b1810';
      ctx.font = '21px sans-serif';
      ctx.fillText(
          'concluiu com êxito todas as 6 Salas Históricas da Inteligência Artificial e os desafios do parque.',
          certW / 2,
          508
      );

      const stats = [
        { label: 'PONTUAÇÃO TOTAL', value: `${victoryXp ?? engine.xp} XP` },
        { label: 'ERAS CONCLUÍDAS', value: '6 / 6 Eras' },
        { label: 'RELÍQUIAS', value: '6 / 6 Coletadas' },
        { label: 'TEMPO DE JORNADA', value: formatDuration(elapsedSeconds) },
      ];

      const boxW = 225;
      const boxH = 95;
      const gap = 24;
      const startX = (certW - (boxW * 4 + gap * 3)) / 2;
      const boxY = 556;

      stats.forEach((st, idx) => {
        const bx = startX + idx * (boxW + gap);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(bx, boxY, boxW, boxH);
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, boxY, boxW, boxH);

        ctx.fillStyle = '#92400e';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(st.label, bx + boxW / 2, boxY + 32);

        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(st.value, bx + boxW / 2, boxY + 68);
      });

      const today = new Date().toLocaleDateString('pt-BR');
      ctx.fillStyle = '#78350f';
      ctx.font = '16px sans-serif';
      ctx.fillText(
          `Emitido em ${today} • Projeto Integrador: Vitor Inácio Prudente & Guilherme Costa`,
          certW / 2,
          745
      );
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText('NeuroQuest Brasil — Educação Gamificada em IA', certW / 2, 775);

      const link = document.createElement('a');
      link.download = `Certificado-NeuroQuest-${finalName.replace(/\s+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setDownloadingCert(false);
    }
  };

  const currentRoom = engine.rooms[engine.roomIndex];
  const completedCount = engine.completedRooms.filter(Boolean).length;

  const locationLabel =
      engine.screen === 'exterior'
          ? 'Sítio do Museu da IA'
          : engine.screen === 'room' && currentRoom
              ? `Sala ${currentRoom.id}/6 • ${currentRoom.era}`
              : engine.screen === 'parkour'
                  ? `Travessia • Era ${engine.parkour.fromIdx + 1}`
                  : 'Início';

  const currentDialogueObj = engine.dialogue.npcObj;
  const currentStepData = currentDialogueObj?.conversation?.[engine.dialogue.step];
  const isTextFinished = engine.dialogue.shownChars >= engine.dialogue.fullText.length;

  return (
      <SafeAreaView style={styles.root}>
        {/* Canvas principal do jogo */}
        <View style={styles.canvasContainer}>
      <View pointerEvents="none" style={styles.sponsorBadge}>
        <Text style={styles.sponsorGoogle}>
          <Text style={{ color: '#4285F4' }}>G</Text>
          <Text style={{ color: '#EA4335' }}>o</Text>
          <Text style={{ color: '#FBBC05' }}>o</Text>
          <Text style={{ color: '#4285F4' }}>g</Text>
          <Text style={{ color: '#34A853' }}>l</Text>
          <Text style={{ color: '#EA4335' }}>e</Text>
        </Text>
      </View>

{Platform.OS === 'web' ? (
              React.createElement('canvas', {
                ref: canvasRef,
                onPointerDown: (e: { clientX: number; clientY: number }) =>
                    engine.handlePointerDown(e.clientX, e.clientY),
                style: {
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  touchAction: 'none',
                  userSelect: 'none',
                },
              })
          ) : (
              <View style={styles.nativeFallback}>
                <Text style={styles.nativeFallbackText}>
                  Execute no navegador com: npx expo start --web
                </Text>
              </View>
          )}
        </View>

        {/* HUD Superior Sucinto (linha única e compacta) */}
        {engine.screen !== 'title' && (
            <View style={[styles.hudRow, isNarrowWidth && { flexDirection: 'column', alignItems: 'flex-start', gap: 4 }]} pointerEvents="box-none">
              <View style={styles.hudCard}>
                <NeuroQuestLogo size="sm" compact={isNarrowWidth} />
                <View style={styles.hudDivider} />
                <Text style={styles.hudLocationText} numberOfLines={1}>
                  {locationLabel}
                </Text>
              </View>

              <View style={styles.hudCard}>
                {!isNarrowWidth && (
                    <View style={styles.eraBadgesRow}>
                      {engine.completedRooms.map((done, idx) => (
                          <View
                              key={idx}
                              style={[
                                styles.eraBadge,
                                done ? styles.eraBadgeDone : styles.eraBadgePending,
                              ]}
                          >
                            <Text
                                style={[
                                  styles.eraBadgeText,
                                  done ? styles.eraBadgeTextDone : styles.eraBadgeTextPending,
                                ]}
                            >
                              {idx + 1}
                            </Text>
                          </View>
                      ))}
                    </View>
                )}

                <View style={styles.xpPill}>
                  <Text style={styles.xpText}>⭐ {engine.xp} XP</Text>
                </View>

                <TouchableOpacity
                    onPress={handleToggleAudio}
                    style={styles.hudIconBtn}
                    activeOpacity={0.8}
                >
                  <Text style={styles.hudIconText}>{muted ? '🔇' : '🔊'}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={handleRestartJourney}
                    style={styles.hudIconBtn}
                    activeOpacity={0.8}
                >
                  <Text style={styles.hudIconText}>↺</Text>
                </TouchableOpacity>
              </View>
            </View>
        )}

        {/* Tela Inicial com Logotipo Grande */}
        {engine.screen === 'title' && (
            <View style={styles.overlayBackdrop}>
              <ScrollView
                  contentContainerStyle={styles.centeredScroll}
                  showsVerticalScrollIndicator={false}
              >
                <View style={styles.outerParchmentCard}>
                  <View
                      style={[
                        styles.innerParchmentCard,
                        isCompactHeight && styles.innerCardCompact,
                      ]}
                  >
                    <NeuroQuestLogo
                        size="xl"
                        compact={isCompactHeight}
                        style={styles.titleLogoSpacing}
                    />

                    <Text style={styles.titleSubtitle}>
                      Explore as 6 Eras da Inteligência Artificial em uma aventura interativa!
                    </Text>

                    <View style={styles.inputGroup}>
                      <Text style={styles.inputLabel}>
                        SEU NOME (PARA O CERTIFICADO FINAL)
                      </Text>
                      <TextInput
                          value={playerName}
                          onChangeText={setPlayerName}
                          placeholder="Digite seu nome completo..."
                          placeholderTextColor="#9ca3af"
                          style={styles.textInput}
                      />
                    </View>

                    <TouchableOpacity
                        onPress={handleStartJourney}
                        style={styles.primaryButton}
                        activeOpacity={0.85}
                    >
                      <Text style={styles.primaryButtonText}>▶ Iniciar Jornada no Museu</Text>
                    </TouchableOpacity>

                    <View style={styles.controlsHintRow}>
                      <Text style={styles.controlsHintText}>WASD / Setas ou toque no chão</Text>
                      <Text style={styles.controlsHintText}>Espaço: Pular • E: Interagir</Text>
                    </View>
                  </View>
                </View>
              </ScrollView>
            </View>
        )}

        {/* Caixa de Diálogo com NPC */}
        {engine.dialogue.open && currentDialogueObj && (
            <View style={styles.dialogueWrapper}>
              <TouchableOpacity
                  activeOpacity={0.95}
                  onPress={() => {
                    if (!isTextFinished) {
                      engine.dialogue.shownChars = engine.dialogue.fullText.length;
                      forceRender();
                    }
                  }}
                  style={styles.dialogueBox}
              >
                <View style={styles.dialogueHeader}>
                  <View style={styles.npcTag}>
                    <Text style={styles.npcTagText}>💬 {currentDialogueObj.name}</Text>
                  </View>
                  <TouchableOpacity
                      onPress={() => engine.closeDialogue()}
                      style={styles.closeDialogueBtn}
                  >
                    <Text style={styles.closeDialogueText}>Fechar ✕</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.dialogueBody}>
                  {engine.dialogue.fullText || ''}
                </Text>

                {isTextFinished && (
                    <View style={styles.dialogueChoicesRow}>
                      {!(currentStepData?.options?.length || currentStepData?.choices?.length) ? (
                          <TouchableOpacity
                              onPress={() => engine.advanceDialogueChoice(-1)}
                              style={styles.choiceConfirmBtn}
                              activeOpacity={0.85}
                          >
                            <Text style={styles.choiceBtnText}>Continuar Jornada ✔</Text>
                          </TouchableOpacity>
                      ) : (
                          (currentStepData.options || currentStepData.choices || []).map((opt: { next: number; label: string | number | bigint | boolean | React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | Iterable<React.ReactNode> | React.ReactPortal | Promise<string | number | bigint | boolean | React.ReactPortal | React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | Iterable<React.ReactNode> | null | undefined> | null | undefined; }, idx: React.Key | null | undefined) => (
                              <TouchableOpacity
                                  key={idx}
                                  onPress={() => engine.advanceDialogueChoice(opt.next)}
                                  style={styles.choiceOptionBtn}
                                  activeOpacity={0.85}
                              >
                                <Text style={styles.choiceBtnText}>▸ {opt.label}</Text>
                              </TouchableOpacity>
                          ))
                      )}
                    </View>
                )}
              </TouchableOpacity>
            </View>
        )}

        {/* Controles Táteis na Tela */}
        {engine.screen !== 'title' &&
            !engine.dialogue.open &&
            activeMinigameRoom === null &&
            victoryXp === null && (
                <View style={styles.touchControlsRow} pointerEvents="box-none">
                  <View style={styles.dpadContainer}>
                    <View style={styles.dpadRow}>
                      <View style={styles.dpadSpacer} />
                      <TouchableOpacity
                          onPressIn={() => (engine.touch.up = true)}
                          onPressOut={() => (engine.touch.up = false)}
                          style={styles.dpadBtn}
                      >
                        <Text style={styles.dpadBtnText}>▲</Text>
                      </TouchableOpacity>
                      <View style={styles.dpadSpacer} />
                    </View>
                    <View style={styles.dpadRow}>
                      <TouchableOpacity
                          onPressIn={() => (engine.touch.left = true)}
                          onPressOut={() => (engine.touch.left = false)}
                          style={styles.dpadBtn}
                      >
                        <Text style={styles.dpadBtnText}>◀</Text>
                      </TouchableOpacity>
                      <View style={styles.dpadSpacer} />
                      <TouchableOpacity
                          onPressIn={() => (engine.touch.right = true)}
                          onPressOut={() => (engine.touch.right = false)}
                          style={styles.dpadBtn}
                      >
                        <Text style={styles.dpadBtnText}>▶</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.dpadRow}>
                      <View style={styles.dpadSpacer} />
                      <TouchableOpacity
                          onPressIn={() => (engine.touch.down = true)}
                          onPressOut={() => (engine.touch.down = false)}
                          style={styles.dpadBtn}
                      >
                        <Text style={styles.dpadBtnText}>▼</Text>
                      </TouchableOpacity>
                      <View style={styles.dpadSpacer} />
                    </View>
                  </View>

                  <View style={styles.actionButtonsRow}>
                    <TouchableOpacity
                        onPress={() => engine.triggerJump()}
                        style={[styles.actionBtn, styles.jumpBtn]}
                        activeOpacity={0.85}
                    >
                      <Text style={styles.actionBtnText}>Pular</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => engine.triggerInteract()}
                        style={[styles.actionBtn, styles.interactBtn]}
                        activeOpacity={0.85}
                    >
                      <Text style={styles.actionBtnText}>Ação</Text>
                    </TouchableOpacity>
                  </View>
                </View>
            )}

        {/* Modal de Desafio da Era */}
        <Modal
            visible={activeMinigameRoom !== null}
            transparent
            animationType="fade"
            onRequestClose={() => {}}
        >
          <View style={styles.modalBackdrop}>
            {activeMinigameRoom !== null && (
                <View style={styles.quizCard}>
                  <View style={styles.quizHeader}>
                    <View style={styles.quizBadge}>
                      <Text style={styles.quizBadgeText}>
                        DESAFIO • ERA {activeMinigameRoom + 1}/6
                      </Text>
                    </View>
                    <Text style={styles.quizEraText}>
                      {engine.rooms[activeMinigameRoom]?.era}
                    </Text>
                  </View>

                  <Text style={styles.quizQuestion}>
                    {getCurrentChallenge(activeMinigameRoom).question}
                  </Text>

                  <View style={styles.quizOptionsList}>
                    {getCurrentChallenge(activeMinigameRoom).options.map((opt, idx) => {
                      const selected = selectedOption === idx;
                      return (
                          <TouchableOpacity
                              key={idx}
                              onPress={() => {
                                if (quizFeedback !== null) return;
                                setSelectedOption(idx);
                              }}
                              style={[
                                styles.quizOptionBtn,
                                selected && styles.quizOptionBtnSelected,
                              ]}
                              activeOpacity={0.85}
                          >
                            <Text style={styles.quizOptionText}>
                              <Text style={styles.quizOptionLetter}>
                                {String.fromCharCode(65 + idx)}.{' '}
                              </Text>
                              {opt}
                            </Text>
                          </TouchableOpacity>
                      );
                    })}
                  </View>

                  {quizFeedback && (
                      <View
                          style={[
                            styles.feedbackBox,
                            quizFeedback.ok ? styles.feedbackOk : styles.feedbackErr,
                          ]}
                      >
                        <Text
                            style={[
                              styles.feedbackText,
                              quizFeedback.ok ? styles.feedbackTextOk : styles.feedbackTextErr,
                            ]}
                        >
                          {quizFeedback.text}
                        </Text>
                      </View>
                  )}

                  <View style={styles.quizFooter}>
                    <TouchableOpacity
                        onPress={handleConfirmQuizAnswer}
                        disabled={selectedOption === null || quizFeedback !== null}
                        style={[
                          styles.primaryButton,
                          (selectedOption === null || quizFeedback !== null) && styles.disabledButton,
                        ]}
                        activeOpacity={0.85}
                    >
                      <Text style={styles.primaryButtonText}>Confirmar Resposta ✔</Text>
                    </TouchableOpacity>
                  </View>
                </View>
            )}
          </View>
        </Modal>

        {/* Modal Final — Certificado de Conclusão com Logotipo Grande */}
        <Modal
            visible={victoryXp !== null}
            transparent
            animationType="fade"
            onRequestClose={() => {}}
        >
          <View style={styles.modalBackdrop}>
            <ScrollView
                contentContainerStyle={styles.centeredScroll}
                showsVerticalScrollIndicator={false}
            >
              <View style={styles.certOuterCard}>
                <View
                    style={[
                      styles.certInnerCard,
                      isCompactHeight && styles.innerCardCompact,
                    ]}
                >
                  <NeuroQuestLogo
                      size="lg"
                      compact={isCompactHeight}
                      style={styles.certLogoSpacing}
                  />

                  <Text style={styles.certTitle}>CERTIFICADO DE CONCLUSÃO</Text>
                  <Text style={styles.certSubtitle}>
                    Museu Interativo da História da Inteligência Artificial
                  </Text>

                  <View style={styles.certNameBox}>
                    <Text style={styles.certNameLabel}>NOME NO CERTIFICADO (EDITÁVEL)</Text>
                    <TextInput
                        value={playerName}
                        onChangeText={setPlayerName}
                        style={styles.certNameInput}
                    />
                  </View>

                  <Text style={styles.certDescription}>
                    Concluiu com sucesso todas as 6 Salas Históricas da IA e superou os desafios do parque!
                  </Text>

                  <View style={styles.statsGrid}>
                    <View style={[styles.statCard, isNarrowWidth && styles.statCardHalf]}>
                      <Text style={styles.statLabel}>PONTUAÇÃO</Text>
                      <Text style={styles.statValue}>{victoryXp ?? engine.xp} XP</Text>
                    </View>
                    <View style={[styles.statCard, isNarrowWidth && styles.statCardHalf]}>
                      <Text style={styles.statLabel}>SALAS / ERAS</Text>
                      <Text style={[styles.statValue, styles.statGreen]}>
                        {Math.max(completedCount, 6)}/6
                      </Text>
                    </View>
                    <View style={[styles.statCard, isNarrowWidth && styles.statCardHalf]}>
                      <Text style={styles.statLabel}>RELÍQUIAS</Text>
                      <Text style={[styles.statValue, styles.statAmber]}>6/6</Text>
                    </View>
                    <View style={[styles.statCard, isNarrowWidth && styles.statCardHalf]}>
                      <Text style={styles.statLabel}>TEMPO</Text>
                      <Text style={[styles.statValue, styles.statBlue]}>
                        {formatDuration(elapsedSeconds)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.certActionsRow}>
                    {Platform.OS === 'web' && (
                        <TouchableOpacity
                            onPress={handleDownloadCertificatePng}
                            disabled={downloadingCert}
                            style={[styles.certActionBtn, styles.downloadBtn]}
                            activeOpacity={0.85}
                        >
                          <Text style={styles.certActionText}>
                            {downloadingCert ? 'Gerando PNG...' : '⬇ Baixar Certificado (PNG)'}
                          </Text>
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity
                        onPress={handleRestartJourney}
                        style={[styles.certActionBtn, styles.restartBtn]}
                        activeOpacity={0.85}
                    >
                      <Text style={styles.certActionText}>↺ Jogar Novamente</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </ScrollView>
          </View>
        </Modal>
      </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  sponsorBadge: {
    position: 'absolute',
    bottom: 82,
    right: 14,
    zIndex: 40,
    backgroundColor: 'rgba(255, 250, 240, 0.94)',
    borderWidth: 2,
    borderColor: '#2b1810',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 3,
    elevation: 4,
  },
  sponsorGoogle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.4,
    lineHeight: 20,
  },

root: {
    flex: 1,
    backgroundColor: '#1f140d',
  },
  canvasContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  nativeFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  nativeFallbackText: {
    color: '#fef3c7',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },

  /* HUD Superior */
  hudRow: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  hudCard: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    maxWidth: '100%',
    backgroundColor: 'rgba(43, 24, 16, 0.92)',
    borderWidth: 2,
    borderColor: '#d97706',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 11,
    gap: 5,
  },
  hudLocationText: {
    color: '#fef3c7',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  hudDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(217, 119, 6, 0.5)',
  },
  eraBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eraBadge: {
    width: 20,
    height: 20,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  eraBadgeDone: {
    backgroundColor: '#10b981',
    borderColor: '#a7f3d0',
  },
  eraBadgePending: {
    backgroundColor: '#451a03',
    borderColor: '#92400e',
  },
  eraBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  eraBadgeTextDone: {
    color: '#022c22',
  },
  eraBadgeTextPending: {
    color: '#fcd34d',
  },
  xpPill: {
    backgroundColor: '#451a03',
    borderWidth: 1,
    borderColor: '#d97706',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  xpText: {
    color: '#fcd34d',
    fontSize: 12,
    fontWeight: '800',
  },
  hudIconBtn: {
    backgroundColor: '#78350f',
    borderWidth: 1,
    borderColor: '#d97706',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  hudIconText: {
    color: '#fef3c7',
    fontSize: 12,
    fontWeight: '700',
  },

  /* Tela Inicial */
  overlayBackdrop: {
    ...StyleSheet.absoluteFill,
    zIndex: 30,
    backgroundColor: 'rgba(26, 15, 10, 0.88)',
  },
  centeredScroll: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  outerParchmentCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#fff3d6',
    borderWidth: 4,
    borderColor: '#78350f',
    borderRadius: 18,
    padding: 10,
  },
  innerParchmentCard: {
    backgroundColor: '#faf8f5', // Mesma tonalidade do fundo do logotipo
    borderWidth: 2,
    borderColor: '#d97706',
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 18,
    alignItems: 'center',
  },
  innerCardCompact: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  titleLogoSpacing: {
    marginBottom: 8,
  },
  titleSubtitle: {
    color: '#78350f',
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 14,
  },
  inputGroup: {
    width: '100%',
    marginBottom: 14,
  },
  inputLabel: {
    color: '#78350f',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    marginBottom: 5,
  },
  textInput: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#b45309',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#2b1810',
    fontSize: 15,
    fontWeight: '600',
  },
  primaryButton: {
    width: '100%',
    backgroundColor: '#16a34a',
    borderBottomWidth: 4,
    borderColor: '#14532d',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  controlsHintRow: {
    width: '100%',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: '#e7dcc8',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  controlsHintText: {
    color: '#92400e',
    fontSize: 11,
    fontWeight: '600',
  },

  /* Caixa de Diálogo */
  dialogueWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    zIndex: 30,
    alignItems: 'center',
  },
  dialogueBox: {
    width: '100%',
    maxWidth: 660,
    backgroundColor: '#faf8f5',
    borderWidth: 4,
    borderColor: '#5c2b0e',
    borderRadius: 16,
    padding: 15,
  },
  dialogueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  npcTag: {
    backgroundColor: '#78350f',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  npcTagText: {
    color: '#fef3c7',
    fontSize: 13,
    fontWeight: '800',
  },
  closeDialogueBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  closeDialogueText: {
    color: '#78350f',
    fontSize: 12,
    fontWeight: '700',
  },
  dialogueBody: {
    color: '#2b1810',
    fontSize: 14.5,
    
    fontWeight: '500',
    minHeight: 48,
    marginBottom: 10,
  
    
    
  
    lineHeight: 22,
  },
  dialogueChoicesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderColor: '#e7dcc8',
  },
  choiceConfirmBtn: {
    backgroundColor: '#16a34a',
    borderBottomWidth: 3,
    borderColor: '#14532d',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  choiceOptionBtn: {
    backgroundColor: '#d97706',
    borderBottomWidth: 3,
    borderColor: '#78350f',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  choiceBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Controles Táteis */
  touchControlsRow: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  dpadContainer: {
    width: 112,
    height: 112,
    justifyContent: 'space-between',
  },
  dpadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dpadSpacer: {
    width: 34,
    height: 34,
  },
  dpadBtn: {
    width: 34,
    height: 34,
    backgroundColor: 'rgba(43, 24, 16, 0.85)',
    borderWidth: 1.5,
    borderColor: '#f59e0b',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dpadBtnText: {
    color: '#fef3c7',
    fontSize: 13,
    fontWeight: '800',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
  },
  jumpBtn: {
    backgroundColor: '#0284c7',
    borderColor: '#bae6fd',
  },
  interactBtn: {
    backgroundColor: '#d97706',
    borderColor: '#fde68a',
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },

  /* Modais (Quiz & Certificado) */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  quizCard: {
    width: '100%',
    maxWidth: 540,
    backgroundColor: '#faf8f5',
    borderWidth: 4,
    borderColor: '#78350f',
    borderRadius: 18,
    padding: 18,
  },
  quizHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  quizBadge: {
    backgroundColor: '#d97706',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  quizBadgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  quizEraText: {
    color: '#78350f',
    fontSize: 12,
    fontWeight: '700',
  },
  quizQuestion: {
    color: '#2b1810',
    fontSize: 15.5,
    fontWeight: '800',
    lineHeight: 21,
    marginBottom: 12,
  },
  quizOptionsList: {
    gap: 8,
    marginBottom: 12,
  },
  quizOptionBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#e5d5b7',
    borderRadius: 10,
    padding: 11,
  },
  quizOptionBtnSelected: {
    backgroundColor: '#fde68a',
    borderColor: '#78350f',
  },
  quizOptionText: {
    color: '#2b1810',
    fontSize: 13,
    fontWeight: '600',
  },
  quizOptionLetter: {
    fontWeight: '800',
  },
  feedbackBox: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    marginBottom: 12,
  },
  feedbackOk: {
    backgroundColor: '#d1fae5',
    borderColor: '#10b981',
  },
  feedbackErr: {
    backgroundColor: '#fee2e2',
    borderColor: '#ef4444',
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: '700',
  },
  feedbackTextOk: {
    color: '#065f46',
  },
  feedbackTextErr: {
    color: '#991b1b',
  },
  quizFooter: {
    alignItems: 'flex-end',
  },

  /* Certificado Final */
  certOuterCard: {
    width: '100%',
    maxWidth: 620,
    backgroundColor: '#fff3d6',
    borderWidth: 4,
    borderColor: '#78350f',
    borderRadius: 18,
    padding: 10,
  },
  certInnerCard: {
    backgroundColor: '#faf8f5', // Mesma tonalidade do fundo do logotipo
    borderWidth: 2,
    borderColor: '#d97706',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: 'center',
  },
  certLogoSpacing: {
    marginBottom: 6,
  },
  certTitle: {
    color: '#78350f',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  certSubtitle: {
    color: '#92400e',
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  certNameBox: {
    width: '100%',
    maxWidth: 380,
    marginBottom: 10,
  },
  certNameLabel: {
    color: '#78350f',
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  certNameInput: {
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#b45309',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    color: '#1e3a8a',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  certDescription: {
    color: '#2b1810',
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 12,
  },
  statsGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  statCard: {
    flex: 1,
    minWidth: 115,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#f59e0b',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  statCardHalf: {
    flexBasis: '47%',
  },
  statLabel: {
    color: '#92400e',
    fontSize: 9.5,
    fontWeight: '800',
  },
  statValue: {
    color: '#2b1810',
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
  statGreen: {
    color: '#047857',
  },
  statAmber: {
    color: '#b45309',
  },
  statBlue: {
    color: '#0369a1',
  },
  certActionsRow: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  certActionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderBottomWidth: 3,
  },
  downloadBtn: {
    backgroundColor: '#1d4ed8',
    borderColor: '#1e3a8a',
  },
  restartBtn: {
    backgroundColor: '#16a34a',
    borderColor: '#14532d',
  },
  certActionText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '800',
  },
});

export default NeuroQuestScreen;