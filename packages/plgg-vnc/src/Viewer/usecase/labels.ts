import { type SoftStr } from "plgg";

/** Every text the viewer shows. */
export type ViewerLabels = Readonly<{
  target: SoftStr;
  targetHint: SoftStr;
  username: SoftStr;
  usernameHint: SoftStr;
  password: SoftStr;
  connect: SoftStr;
  reconnect: SoftStr;
  connecting: SoftStr;
  cancel: SoftStr;
  connected: SoftStr;
  disconnect: SoftStr;
  ctrlAltDel: SoftStr;
  text: SoftStr;
  typeText: SoftStr;
  sendClipboard: SoftStr;
  ended: SoftStr;
  notConnected: SoftStr;
  Unreachable: SoftStr;
  CredentialsRequired: SoftStr;
  AuthenticationFailed: SoftStr;
  Unsupported: SoftStr;
  ProtocolViolation: SoftStr;
  ConnectionLost: SoftStr;
}>;

export const englishLabels: ViewerLabels = {
  target: "VNC server",
  targetHint: "host:5900",
  username: "User name",
  usernameHint: "Only if the server asks for one",
  password: "Password",
  connect: "Connect",
  reconnect: "Connect again",
  connecting: "Connecting…",
  cancel: "Cancel",
  connected: "Connected",
  disconnect: "Disconnect",
  ctrlAltDel: "Ctrl+Alt+Del",
  text: "Text",
  typeText: "Type it",
  sendClipboard: "Copy to remote clipboard",
  ended: "You disconnected.",
  notConnected: "Not connected",
  Unreachable:
    "The VNC server could not be reached. Check the address and that the server is running.",
  CredentialsRequired:
    "This server needs a password (or a user name and a password).",
  AuthenticationFailed:
    "The server refused the login. Check the password.",
  Unsupported:
    "This server requires something the viewer does not support.",
  ProtocolViolation:
    "The server's answer could not be understood.",
  ConnectionLost: "The connection was lost.",
};

export const japaneseLabels: ViewerLabels = {
  target: "VNC サーバー",
  targetHint: "ホスト名:5900",
  username: "ユーザー名",
  usernameHint: "サーバーが求める場合だけ入力",
  password: "パスワード",
  connect: "接続",
  reconnect: "もう一度接続",
  connecting: "接続しています…",
  cancel: "中止",
  connected: "接続中",
  disconnect: "切断",
  ctrlAltDel: "Ctrl+Alt+Del",
  text: "テキスト",
  typeText: "キー入力として送る",
  sendClipboard: "リモートのクリップボードへ送る",
  ended: "切断しました。",
  notConnected: "接続していません",
  Unreachable:
    "VNC サーバーに接続できませんでした。アドレスと、サーバーが動いているかを確かめてください。",
  CredentialsRequired:
    "このサーバーにはパスワード（またはユーザー名とパスワード）が必要です。",
  AuthenticationFailed:
    "サーバーに認証を拒否されました。パスワードを確かめてください。",
  Unsupported:
    "このサーバーが求める方式には対応していません。",
  ProtocolViolation:
    "サーバーの応答を解釈できませんでした。",
  ConnectionLost: "接続が切れました。",
};
