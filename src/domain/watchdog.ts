// ==========================================
// 🛡️ Gateway 安全構造（READY ウォッチドッグ）
// ==========================================
//
// 📝 ログイン後に READY が来ない「サイレント停滞」を検知し、プロセスを
//    終了させて pm2 に再起動させる。接続自体は生きていてハートビート
//    ACK も返る状態では discord.js の自動再接続が働かない場合がある
//    ための保険。
// 📝 discord.js は Client を destroy すると同じインスタンスでは
//    再ログインできない（WebSocketManager が再接続不可になる）ため、
//    回復はプロセス再起動に委ねる。

// ===== 1. 閾値 =====

// ⏱️ READY が来ないままこの時間続いたら停滞とみなす（120秒）
export const NOT_READY_LIMIT_MS = 120_000;
// ⏱️ ウォッチドッグの確認間隔（30秒）
export const WATCHDOG_INTERVAL_MS = 30_000;

// ===== 2. READY 受信状況の追跡（判定ロジック） =====
export class ReadyWatchdog {
  private notReadySince: number | null;

  constructor(now: number) {
    this.notReadySince = now;
  }

  // 🔍 現在の READY 状態を観測させる（READY でなくなった瞬間から数える）
  observe(isReady: boolean, now: number): void {
    if (isReady) {
      this.notReadySince = null;
    } else if (this.notReadySince === null) {
      this.notReadySince = now;
    }
  }

  // 🔄 発動（プロセス終了）の起点をリセットする
  onFire(now: number): void {
    this.notReadySince = now;
  }

  // ⏱️ 停滞が制限時間に達したかどうかを判定する
  isExpired(now: number, limitMs: number): boolean {
    return this.notReadySince !== null && now - this.notReadySince >= limitMs;
  }
}
