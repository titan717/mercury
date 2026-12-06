/**
 * Peer-to-peer calls over WebRTC. No media server: audio and video go straight between browsers
 * (or through a TURN relay when a direct path is impossible). Signaling rides the realtime
 * channel as `call.signal` frames, which the API relays to the conversation's members.
 *
 * Topology: a mesh. Whoever is already in the call sends the offer to anyone who joins, so the
 * newcomer only ever answers — no glare. Each tab gets a random `peer` id so one person on two
 * devices is two distinct peers.
 */
import type { CallSignalKind, ClientFrame } from "@shared";

export type CallMedia = "voice" | "video";

export interface SignalOut {
  conversation_id: string;
  call_id: string;
  kind: CallSignalKind;
  media?: CallMedia;
  to?: string;
  data?: Record<string, unknown>;
}

export interface RemotePeer {
  key: string;
  userId: string;
  stream: MediaStream | null;
  mic: boolean;
  camera: boolean;
  screen: boolean;
  state: RTCPeerConnectionState | "new";
  speaking: boolean;
}

export type EngineEvent =
  | { type: "peers" }
  | { type: "local" }
  | { type: "connected" }
  | { type: "reconnecting" }
  | { type: "recovered" }
  | { type: "peer-left"; userId: string; remaining: number }
  | { type: "failed"; reason: string };

const FALLBACK_ICE: RTCIceServer[] = [
  { urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] },
];

export function friendlyMediaError(e: unknown): string {
  const name = (e as { name?: string })?.name ?? "";
  if (name === "NotAllowedError") return "Mercury can't use your microphone or camera. Allow access in your browser's site settings.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No microphone or camera found on this device.";
  if (name === "NotReadableError") return "Another app is using your microphone or camera.";
  if (name === "SecurityError") return "Calls need a secure (https) connection.";
  return (e as Error)?.message || "Couldn't start your microphone or camera.";
}

export const PEER_ID = (() => {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
})();

interface PeerConn extends RemotePeer {
  pc: RTCPeerConnection;
  polite: boolean;
  pendingIce: RTCIceCandidateInit[];
  outIce: RTCIceCandidateInit[];
  iceTimer?: number;
  restartTimer?: number;
  analyser?: { ctx: AudioContext; node: AnalyserNode; buf: Uint8Array<ArrayBuffer> };
  audioEl?: HTMLAudioElement;
}

export class CallEngine {
  readonly peers = new Map<string, PeerConn>();
  local: MediaStream | null = null;
  screenStream: MediaStream | null = null;
  mic = true;
  camera = false;
  screen = false;
  localSpeaking = false;
  private ice: RTCIceServer[] = FALLBACK_ICE;
  private listeners = new Set<(e: EngineEvent) => void>();
  private closed = false;
  private meter?: number;
  private localAnalyser?: { ctx: AudioContext; node: AnalyserNode; buf: Uint8Array<ArrayBuffer> };
  private everConnected = false;
  private audioHost: HTMLDivElement;

  constructor(
    readonly callId: string,
    readonly conversationId: string,
    readonly media: CallMedia,
    private send: (s: SignalOut) => void,
  ) {
    this.camera = media === "video";
    this.audioHost = document.createElement("div");
    this.audioHost.hidden = true;
    document.body.appendChild(this.audioHost);
  }

  on(l: (e: EngineEvent) => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  private emit(e: EngineEvent) {
    this.listeners.forEach((l) => l(e));
  }

  setIce(servers: RTCIceServer[] | null | undefined) {
    if (servers?.length) this.ice = servers;
  }

  /** Ask for mic (and camera for video calls). Voice keeps going if only the camera fails. */
  async openMedia(): Promise<string | null> {
    const audio: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    const video: MediaTrackConstraints = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: "user" };
    try {
      this.local = await navigator.mediaDevices.getUserMedia({ audio, video: this.media === "video" ? video : false });
    } catch (e) {
      if (this.media !== "video") throw e;
      // Camera blocked or missing: fall back to voice so the call still happens.
      this.local = await navigator.mediaDevices.getUserMedia({ audio });
      this.camera = false;
      this.startMeter();
      this.emit({ type: "local" });
      return friendlyMediaError(e);
    }
    this.startMeter();
    this.emit({ type: "local" });
    return null;
  }

  /** Someone joined: the existing participant makes the offer. */
  async connectTo(userId: string, peer: string) {
    if (this.closed) return;
    const p = this.ensurePeer(userId, peer, false);
    await this.negotiate(p);
  }

  async handle(from: string, kind: CallSignalKind, data: Record<string, unknown> = {}) {
    if (this.closed) return;
    const peer = String(data.peer ?? "");
    if (!peer) return;
    if (data.target && data.target !== PEER_ID) return;
    const key = `${from}:${peer}`;
    if (kind === "offer") {
      const existing = this.peers.get(key);
      // Glare: both sides offered at once. The impolite side keeps its offer; the polite one yields.
      if (existing && existing.pc.signalingState === "have-local-offer" && !existing.polite) return;
      const p = existing ?? this.ensurePeer(from, peer, true);
      const desc = data.sdp as RTCSessionDescriptionInit;
      await p.pc.setRemoteDescription(desc);
      await this.drainIce(p);
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      this.signal("answer", from, { target: peer, sdp: p.pc.localDescription?.toJSON() });
      this.announceMedia(from, peer);
    } else if (kind === "answer") {
      const p = this.peers.get(key);
      if (!p || p.pc.signalingState !== "have-local-offer") return;
      await p.pc.setRemoteDescription(data.sdp as RTCSessionDescriptionInit);
      await this.drainIce(p);
      this.announceMedia(from, peer);
    } else if (kind === "ice") {
      const p = this.peers.get(key);
      const list = (data.candidates as RTCIceCandidateInit[]) ?? [];
      if (!p) return;
      for (const c of list) {
        if (p.pc.remoteDescription) await p.pc.addIceCandidate(c).catch(() => {});
        else p.pendingIce.push(c);
      }
    } else if (kind === "media") {
      const p = this.peers.get(key);
      if (!p) return;
      p.mic = data.mic !== false;
      p.camera = !!data.camera;
      p.screen = !!data.screen;
      this.emit({ type: "peers" });
    } else if (kind === "hangup") {
      this.drop(key);
    }
  }

  private ensurePeer(userId: string, peer: string, polite: boolean): PeerConn {
    const key = `${userId}:${peer}`;
    const have = this.peers.get(key);
    if (have) return have;
    const pc = new RTCPeerConnection({ iceServers: this.ice, bundlePolicy: "max-bundle" });
    const p: PeerConn = {
      key,
      userId,
      pc,
      polite,
      stream: null,
      mic: true,
      camera: false,
      screen: false,
      state: "new",
      speaking: false,
      pendingIce: [],
      outIce: [],
    };
    this.peers.set(key, p);
    for (const t of this.local?.getTracks() ?? []) pc.addTrack(t, this.local!);
    const screenTrack = this.screenStream?.getVideoTracks()[0];
    if (screenTrack) this.replaceVideo(p, screenTrack);
    if (this.media === "video" && !this.local?.getVideoTracks().length) pc.addTransceiver("video", { direction: "recvonly" });

    pc.onicecandidate = (e) => {
      if (!e.candidate) return;
      p.outIce.push(e.candidate.toJSON());
      // Batch candidates: one relay hop instead of a dozen.
      if (!p.iceTimer)
        p.iceTimer = window.setTimeout(() => {
          p.iceTimer = undefined;
          const candidates = p.outIce.splice(0);
          if (candidates.length) this.signal("ice", userId, { target: peer, candidates });
        }, 80);
    };
    pc.ontrack = (e) => {
      const stream = e.streams[0] ?? new MediaStream([e.track]);
      p.stream = stream;
      if (e.track.kind === "audio") this.playAudio(p, stream);
      e.track.onunmute = () => this.emit({ type: "peers" });
      this.emit({ type: "peers" });
    };
    pc.onconnectionstatechange = () => {
      p.state = pc.connectionState;
      if (pc.connectionState === "connected") {
        clearTimeout(p.restartTimer);
        if (!this.everConnected) {
          this.everConnected = true;
          this.emit({ type: "connected" });
        } else this.emit({ type: "recovered" });
      } else if (pc.connectionState === "disconnected") {
        this.emit({ type: "reconnecting" });
        // Give the network a moment, then restart ICE from the offering side.
        clearTimeout(p.restartTimer);
        p.restartTimer = window.setTimeout(() => {
          if (pc.connectionState !== "connected" && !p.polite) void this.negotiate(p, true);
        }, 2500);
      } else if (pc.connectionState === "failed") {
        if (!p.polite) void this.negotiate(p, true);
        clearTimeout(p.restartTimer);
        p.restartTimer = window.setTimeout(() => {
          if (pc.connectionState === "failed") {
            this.drop(key);
            if (!this.peers.size) this.emit({ type: "failed", reason: "The connection dropped and couldn't recover." });
          }
        }, 12000);
      }
      this.emit({ type: "peers" });
    };
    this.emit({ type: "peers" });
    return p;
  }

  private async negotiate(p: PeerConn, iceRestart = false) {
    try {
      const offer = await p.pc.createOffer({ iceRestart });
      await p.pc.setLocalDescription(offer);
      const [userId, peer] = [p.userId, p.key.slice(p.userId.length + 1)];
      this.signal("offer", userId, { target: peer, sdp: p.pc.localDescription?.toJSON() });
    } catch {
      /* the next state change retries */
    }
  }

  private async drainIce(p: PeerConn) {
    for (const c of p.pendingIce.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
  }

  private playAudio(p: PeerConn, stream: MediaStream) {
    if (!p.audioEl) {
      p.audioEl = document.createElement("audio");
      p.audioEl.autoplay = true;
      this.audioHost.appendChild(p.audioEl);
    }
    p.audioEl.srcObject = stream;
    void p.audioEl.play().catch(() => this.emit({ type: "peers" }));
    p.analyser = this.makeAnalyser(stream) ?? undefined;
  }

  /** Browsers may block autoplay until a tap. */
  get audioBlocked() {
    for (const p of this.peers.values()) if (p.audioEl && p.audioEl.paused && p.stream) return true;
    return false;
  }
  async resumeAudio() {
    for (const p of this.peers.values()) await p.audioEl?.play().catch(() => {});
    this.emit({ type: "peers" });
  }

  private makeAnalyser(stream: MediaStream) {
    try {
      if (!stream.getAudioTracks().length) return null;
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaStreamSource(stream);
      const node = ctx.createAnalyser();
      node.fftSize = 512;
      src.connect(node);
      return { ctx, node, buf: new Uint8Array(new ArrayBuffer(node.fftSize)) };
    } catch {
      return null;
    }
  }

  private level(a?: { node: AnalyserNode; buf: Uint8Array<ArrayBuffer> }) {
    if (!a) return 0;
    a.node.getByteTimeDomainData(a.buf);
    let sum = 0;
    for (let i = 0; i < a.buf.length; i++) {
      const v = (a.buf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / a.buf.length);
  }

  /** Speaking rings: a cheap RMS meter, 8 times a second. */
  private startMeter() {
    if (this.local) this.localAnalyser = this.makeAnalyser(this.local) ?? undefined;
    clearInterval(this.meter);
    this.meter = window.setInterval(() => {
      let changed = false;
      const me = this.mic && this.level(this.localAnalyser) > 0.04;
      if (me !== this.localSpeaking) {
        this.localSpeaking = me;
        changed = true;
      }
      for (const p of this.peers.values()) {
        const s = p.mic && this.level(p.analyser) > 0.04;
        if (s !== p.speaking) {
          p.speaking = s;
          changed = true;
        }
      }
      if (changed) this.emit({ type: "peers" });
    }, 125);
  }

  setMic(on: boolean) {
    this.mic = on;
    this.local?.getAudioTracks().forEach((t) => (t.enabled = on));
    this.announceMedia();
    this.emit({ type: "local" });
  }

  async setCamera(on: boolean): Promise<string | null> {
    if (on && !this.local?.getVideoTracks().length) {
      try {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } } });
        const track = cam.getVideoTracks()[0];
        this.local?.addTrack(track);
        for (const p of this.peers.values()) {
          if (!this.screen) this.replaceVideo(p, track);
        }
      } catch (e) {
        return friendlyMediaError(e);
      }
    }
    this.camera = on;
    this.local?.getVideoTracks().forEach((t) => (t.enabled = on));
    this.announceMedia();
    this.emit({ type: "local" });
    return null;
  }

  async setScreen(on: boolean): Promise<string | null> {
    if (on) {
      try {
        this.screenStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } }, audio: false });
      } catch (e) {
        return (e as { name?: string })?.name === "NotAllowedError" ? null : friendlyMediaError(e);
      }
      const track = this.screenStream.getVideoTracks()[0];
      track.onended = () => void this.setScreen(false);
      for (const p of this.peers.values()) this.replaceVideo(p, track);
      this.screen = true;
    } else {
      this.screenStream?.getTracks().forEach((t) => t.stop());
      this.screenStream = null;
      this.screen = false;
      const cam = this.local?.getVideoTracks()[0] ?? null;
      for (const p of this.peers.values()) this.replaceVideo(p, cam);
    }
    this.announceMedia();
    this.emit({ type: "local" });
    return null;
  }

  private replaceVideo(p: PeerConn, track: MediaStreamTrack | null) {
    const tx = p.pc.getTransceivers().find((t) => t.receiver.track?.kind === "video");
    if (tx) {
      if (track && (tx.direction === "recvonly" || tx.direction === "inactive")) {
        tx.direction = "sendrecv";
        void tx.sender.replaceTrack(track);
        void this.negotiate(p);
      } else void tx.sender.replaceTrack(track);
    } else if (track) {
      p.pc.addTrack(track, this.screenStream ?? this.local ?? new MediaStream([track]));
      void this.negotiate(p);
    }
  }

  private announceMedia(to?: string, target?: string) {
    const data = { mic: this.mic, camera: this.camera, screen: this.screen, ...(target ? { target } : {}) };
    this.signal("media", to, data);
  }

  private signal(kind: CallSignalKind, to: string | undefined, data: Record<string, unknown> = {}) {
    if (this.closed && kind !== "hangup") return;
    this.send({ conversation_id: this.conversationId, call_id: this.callId, kind, media: this.media, to, data: { peer: PEER_ID, ...data } });
  }

  private drop(key: string) {
    const p = this.peers.get(key);
    if (!p) return;
    clearTimeout(p.iceTimer);
    clearTimeout(p.restartTimer);
    p.pc.close();
    p.audioEl?.remove();
    void p.analyser?.ctx.close().catch(() => {});
    this.peers.delete(key);
    this.emit({ type: "peer-left", userId: p.userId, remaining: this.peers.size });
    this.emit({ type: "peers" });
  }

  get connectedCount() {
    let n = 0;
    for (const p of this.peers.values()) if (p.state === "connected") n++;
    return n;
  }

  close(notify = true) {
    if (this.closed) return;
    if (notify) this.signal("hangup", undefined);
    this.closed = true;
    clearInterval(this.meter);
    for (const k of Array.from(this.peers.keys())) this.drop(k);
    this.local?.getTracks().forEach((t) => t.stop());
    this.screenStream?.getTracks().forEach((t) => t.stop());
    void this.localAnalyser?.ctx.close().catch(() => {});
    this.audioHost.remove();
    this.listeners.clear();
  }
}

export function toFrame(s: SignalOut): ClientFrame {
  return { t: "call.signal", ...s } as ClientFrame;
}
