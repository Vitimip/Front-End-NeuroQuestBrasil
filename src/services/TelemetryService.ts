import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const API_BASE_URL =
    Platform.OS === 'web'
        ? 'http://localhost:8080'
        : 'http://192.168.0.10:8080'; // troque pelo IPv4 do seu PC se rodar no celular

const STORAGE_KEY = '@neuroquest:telemetry_logs';

export interface TelemetryEvent {
  sessaoId: string;
  salaId: number;
  eixoTematico: string;
  abordagem: string;
  tipoEvento: string;
  acertou: boolean;
  pontuacaoAtual: number;
  detalhesJson?: string;
}

export class TelemetryService {
  private sessaoId: string;
  private logs: TelemetryEvent[] = [];

  constructor() {
    this.sessaoId = `sessao-${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 7)}`;
    this.loadLocalLogs();
  }

  public record(
      salaId: number,
      tipoEvento: string,
      acertou: boolean,
      pontuacaoAtual: number,
      metadata?: Record<string, any>
  ): void {
    const entry: TelemetryEvent = {
      sessaoId: this.sessaoId,
      salaId,
      eixoTematico: 'INTELIGENCIA_ARTIFICIAL',
      abordagem: 'MUSEU_GAMIFICADO',
      tipoEvento,
      acertou,
      pontuacaoAtual,
      detalhesJson: metadata ? JSON.stringify(metadata) : undefined,
    };

    this.logs.push(entry);
    this.saveLocalLogs();
    this.sendToBackend(entry);
  }

  private async sendToBackend(entry: TelemetryEvent): Promise<void> {
    try {
      const response = await fetch(`${API_BASE_URL}/api/v1/interacoes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      });

      if (!response.ok) {
        console.warn(`[TelemetryService] Erro ${response.status} na API`);
      }
    } catch (error) {
      console.warn('[TelemetryService] Back-end offline:', error);
    }
  }

  private async loadLocalLogs(): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) this.logs = JSON.parse(raw);
    } catch {}
  }

  private async saveLocalLogs(): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(this.logs));
    } catch {}
  }
}

export default TelemetryService;